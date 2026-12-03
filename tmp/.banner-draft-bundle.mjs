// ../tmp/banner-draft-63nBpH/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

// src/features/admin/bannerAds/BannerPublishGate.jsx
import { useState } from "react";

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
function fitModeHint(id) {
  return (FIT_MODES.find((mode) => mode.id === text(id)) || FIT_MODES[0]).hint;
}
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
var slotSizeIsSet = (slot) => Boolean(slot) && slot.sizeSet !== false;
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
function pageTypeLabel(type) {
  return TYPE_BY_ID[String(type || "")]?.label || String(type || "\u2014");
}
function pageTypeHint(type) {
  return TYPE_BY_ID[String(type || "")]?.hint || "";
}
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
function imageExtension(name) {
  const raw = text2(name).replace(/\\/g, "/");
  const base = raw.slice(raw.lastIndexOf("/") + 1);
  const dot = base.lastIndexOf(".");
  return dot > 0 ? base.slice(dot).toLowerCase() : "";
}
function mimeOfImageName(name) {
  return BANNER_IMAGE_EXTENSIONS[imageExtension(name)] || "";
}
function imageFormatLabel(mime) {
  const value = normalizeMime(mime);
  if (value === "image/jpeg") return "JPG";
  const subtype = value.split("/")[1] || "";
  return subtype ? subtype.toUpperCase() : "";
}
function imageDisplayName(name) {
  const raw = text2(name).replace(/\\/g, "/");
  const base = raw.slice(raw.lastIndexOf("/") + 1).replace(/[\u0000-\u001f\u007f]/g, "").trim();
  return (base || "\u0431\u0430\u043D\u0435\u0440").slice(0, 200);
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
var asRules = (source) => source && Array.isArray(source.allowedMimeTypes) && source.maxBytes ? source : bannerImageRules(source);
function validateBannerImagePick(file, settings = {}) {
  const rules = asRules(settings);
  if (!file) return { ok: false, error: "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0444\u0430\u0439\u043B \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F." };
  const declaredType = normalizeMime(file.type);
  const declaredName = mimeOfImageName(file.name);
  const candidate = declaredType || declaredName;
  if (!candidate) return { ok: false, error: rules.formatMessage };
  if (!rules.allowedMimeTypes.includes(candidate)) return { ok: false, error: rules.formatMessage };
  const size = Number(file.size) || 0;
  if (size > rules.maxBytes) {
    return { ok: false, error: rules.sizeMessage(size / MB) };
  }
  return { ok: true, error: "" };
}
function imageRefProblem(value) {
  const raw = text2(value);
  if (!raw) return "";
  if (/^https?:\/\/[^\s]+$/i.test(raw)) return "";
  if (/^\/uploads\/[\w.-]+$/.test(raw)) return "";
  return "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043D\u0430 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u0444\u0430\u0439\u043B\u043E\u043C, \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0438\u043C \u043D\u0430 \u0441\u0430\u0439\u0442.";
}
function slotRatioHint(size = {}) {
  const width = Number(size?.width) || 0;
  const height = Number(size?.height) || 0;
  if (!width || !height) return { width: 0, height: 0, ratioLabel: "", text: "" };
  const ratioLabel = proportionLabel(width, height);
  return {
    width,
    height,
    ratioLabel,
    text: `\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u043E\u0432\u0430\u043D\u0438\u0439 \u043C\u0430\u043A\u0435\u0442 \u2014 ${width} \xD7 ${height} px, \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F ${ratioLabel}.`
  };
}
function imageRatioFit(image = {}, place = {}, options = {}) {
  const tolerance = Number(options.tolerance) > 0 ? Number(options.tolerance) : 0.2;
  const width = Number(image?.imageWidth ?? image?.width) || 0;
  const height = Number(image?.imageHeight ?? image?.height) || 0;
  const placeWidth = Number(place?.width) || 0;
  const placeHeight = Number(place?.height) || 0;
  if (!width || !height || !placeWidth || !placeHeight) return { level: "none", message: "", drift: 0 };
  const imageRatio = width / height;
  const placeRatio = placeWidth / placeHeight;
  const drift = Math.abs(imageRatio - placeRatio) / placeRatio;
  if (drift > tolerance) {
    return {
      level: "warn",
      drift,
      message: `\u041F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F \u043C\u0430\u043A\u0435\u0442\u0430 ${width} \xD7 ${height} \u043F\u043E\u043C\u0456\u0442\u043D\u043E \u0432\u0456\u0434\u0440\u0456\u0437\u043D\u044F\u0454\u0442\u044C\u0441\u044F \u0432\u0456\u0434 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u0457 \u043C\u0456\u0441\u0446\u044F ${placeWidth} \xD7 ${placeHeight}. \u041A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u043D\u0435 \u043E\u0431\u0440\u0456\u0436\u0435\u0442\u044C\u0441\u044F, \u0430\u043B\u0435 \u043F\u043E \u043A\u0440\u0430\u044F\u0445 \u0431\u0443\u0434\u0443\u0442\u044C \u043F\u043E\u043B\u044F.`
    };
  }
  return { level: "ok", drift, message: "\u041F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F \u043C\u0430\u043A\u0435\u0442\u0430 \u0437\u0431\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043C\u0456\u0441\u0446\u0435\u043C." };
}
function imageWidthWarning(width, settings = {}) {
  const rules = asRules(settings);
  const value = Number(width) || 0;
  if (!value || !rules.minImageWidth || value >= rules.minImageWidth) return "";
  return `\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0432\u0443\u0436\u0447\u0435 \u0437\u0430 ${rules.minImageWidth} px \u2014 \u043D\u0430 \u0432\u0435\u043B\u0438\u043A\u043E\u043C\u0443 \u0435\u043A\u0440\u0430\u043D\u0456 \u0432\u043E\u043D\u043E \u0440\u043E\u0437\u0442\u044F\u0433\u043D\u0435\u0442\u044C\u0441\u044F.`;
}

// src/lib/bannerSchedule.js
var FORM_SETTINGS_ID = "bannerForm";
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
function isBannerLive(row, now = Date.now()) {
  if (bannerIsArchived(row)) return false;
  if (!text3(row?.imageUrl)) return false;
  return bannerStatus(row, now) === BANNER_STATUS.ACTIVE;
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
var isFamilyPageId = (pageId) => text3(pageId).startsWith(FAMILY_PAGE_PREFIX);
function familyPageType(pageId) {
  return isFamilyPageId(pageId) ? text3(pageId).slice(FAMILY_PAGE_PREFIX.length) : "";
}
var PAGE_TYPE_IDS = new Set(PAGE_TYPES.map((type) => type.id));
var isKnownPageType = (pageType) => PAGE_TYPE_IDS.has(text3(pageType));
function slotServesPage(slot, target = {}) {
  if (!slot) return false;
  const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean);
  if (kinds.includes("global")) return true;
  const wantedType = text3(target.pageType);
  if (!wantedType) return false;
  if (kinds.includes(wantedType)) return true;
  return false;
}
function slotsForPage(slots = [], target = {}) {
  return (Array.isArray(slots) ? slots : []).filter((slot) => slotServesPage(slot, target));
}
function bannerScope(row = {}) {
  return {
    pageId: text3(row?.pageId),
    pageType: text3(row?.pageType),
    pagePath: text3(row?.pagePath)
  };
}
function scopesOverlap(a = {}, b = {}) {
  const A = bannerScope(a);
  const B = bannerScope(b);
  const aEmpty = !A.pageId && !A.pageType && !A.pagePath;
  const bEmpty = !B.pageId && !B.pageType && !B.pagePath;
  if (aEmpty || bEmpty) return true;
  const familyOf = (scope) => familyPageType(scope.pageId) || (scope.pageId ? "" : scope.pageType);
  const aFamily = familyOf(A);
  const bFamily = familyOf(B);
  if (!aFamily && !bFamily) {
    return A.pageId === B.pageId || Boolean(A.pagePath) && A.pagePath === B.pagePath;
  }
  if (aFamily && bFamily) return aFamily === bFamily;
  if (aFamily) return aFamily === B.pageType;
  return bFamily === A.pageType;
}
function bannerOutranks(a = {}, b = {}) {
  const orderA = Number(a?.sortOrder) || 0;
  const orderB = Number(b?.sortOrder) || 0;
  if (orderA !== orderB) return orderA < orderB;
  return String(a?.id ?? "").localeCompare(String(b?.id ?? "")) < 0;
}
function placeHolder(candidate = {}, rows = [], { now = Date.now(), selfId = "" } = {}) {
  const slotKey = text3(candidate?.slotKey || candidate?.slot);
  if (!slotKey) return null;
  const ignore = text3(selfId) || text3(candidate?.id);
  const rivals = (Array.isArray(rows) ? rows : []).filter((row) => row && String(row.id) !== ignore).filter((row) => text3(row.slotKey || row.slot) === slotKey).filter((row) => isBannerLive(row, now)).filter((row) => scopesOverlap(candidate, row));
  if (!rivals.length) return null;
  return rivals.reduce((best, row) => bannerOutranks(row, best) ? row : best, rivals[0]);
}
function placeTakenMessage(holder = {}) {
  const title = text3(holder?.title) || "\u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0438";
  const schedule = scheduleLabel(holder || {});
  const period = /по |^до /.test(schedule) ? ` (${schedule})` : "";
  return `\u0423 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u0432\u0436\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0431\u0430\u043D\u0435\u0440 \xAB${title}\xBB${period}. \u0412 \u043E\u0434\u043D\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043E\u0434\u0438\u043D \u0431\u0430\u043D\u0435\u0440 \u2014 \u0446\u0435\u0439 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F, \u043A\u043E\u043B\u0438 \u043F\u0435\u0440\u0448\u0438\u0439 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F \u0430\u0431\u043E \u0439\u043E\u0433\u043E \u0437\u043D\u0456\u043C\u0443\u0442\u044C.`;
}
function bannerHref(value) {
  const raw = text3(value);
  if (!raw) return "";
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith("/") || /^(mailto|tel):/i.test(raw)) return raw;
  return `https://${raw}`;
}
function hrefProblem(value) {
  const raw = text3(value);
  if (!raw) return "";
  if (/\s/.test(raw)) return "\u0410\u0434\u0440\u0435\u0441\u0430 \u043D\u0435 \u043C\u043E\u0436\u0435 \u043C\u0456\u0441\u0442\u0438\u0442\u0438 \u043F\u0440\u043E\u0431\u0456\u043B\u0456\u0432.";
  if (/^(mailto|tel):/i.test(raw)) return "";
  const withScheme = /^(https?:)?\/\//i.test(raw) ? raw : raw.startsWith("/") ? raw : `https://${raw}`;
  if (withScheme.startsWith("/")) return "";
  try {
    const url = new URL(withScheme);
    if (!/^https?:$/.test(url.protocol)) return "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 http(s), \u0430\u0434\u0440\u0435\u0441\u043E\u044E \u043D\u0430 \u0441\u0430\u0439\u0442\u0456, mailto: \u0430\u0431\u043E tel:";
    if (!url.hostname.includes(".")) return "\u0410\u0434\u0440\u0435\u0441\u0430 \u0432\u0438\u0433\u043B\u044F\u0434\u0430\u0454 \u043D\u0435\u043F\u043E\u0432\u043D\u043E\u044E \u2014 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u0434\u043E\u043C\u0435\u043D.";
    return "";
  } catch {
    return "\u0426\u0435 \u043D\u0435 \u0441\u0445\u043E\u0436\u0435 \u043D\u0430 \u0430\u0434\u0440\u0435\u0441\u0443. \u041F\u0440\u0438\u043A\u043B\u0430\u0434: https://example.com \u0430\u0431\u043E /catalog?category=boxes";
  }
}
var DEFAULT_FORM_SETTINGS = {
  id: FORM_SETTINGS_ID,
  allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
  maxFileSizeMb: 8,
  minImageWidth: 600,
  historyLimit: 500,
  statusLabels: {}
};
var BANNER_TERM_MAX_DAYS = 365;
function formSettings(source = {}) {
  const row = Array.isArray(source) ? source[0] || {} : source && typeof source === "object" ? source : {};
  const allowed = Array.isArray(row.allowedMimeTypes) ? row.allowedMimeTypes.map((type) => text3(type)).filter(Boolean) : null;
  return {
    ...DEFAULT_FORM_SETTINGS,
    ...row,
    id: text3(row.id) || FORM_SETTINGS_ID,
    allowedMimeTypes: allowed && allowed.length ? allowed : DEFAULT_FORM_SETTINGS.allowedMimeTypes,
    maxFileSizeMb: positiveNumber(row.maxFileSizeMb, DEFAULT_FORM_SETTINGS.maxFileSizeMb),
    minImageWidth: positiveNumber(row.minImageWidth, DEFAULT_FORM_SETTINGS.minImageWidth),
    historyLimit: positiveNumber(row.historyLimit, DEFAULT_FORM_SETTINGS.historyLimit),
    statusLabels: row.statusLabels && typeof row.statusLabels === "object" ? row.statusLabels : {}
  };
}
function bannerFitWarning(row = {}, slot = null) {
  return imageRatioFit(row, slot);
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
function validateBannerDraft(input = {}, options = {}) {
  const {
    slots = [],
    now = Date.now(),
    settings = DEFAULT_FORM_SETTINGS,
    publish = false,
    // The banners already on the site, and which of them is being saved: a save
    // into a place that is taken must say so (see «Two banners, one place»).
    siblings = [],
    selfId = ""
  } = options;
  const row = input || {};
  const errors = {};
  const warnings = {};
  const title = text3(row.title);
  if (!title) errors.title = "\u041D\u0430\u0437\u0432\u0430 \u0431\u0430\u043D\u0435\u0440\u0430 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u0430.";
  else if (title.length < 2) errors.title = "\u041D\u0430\u0437\u0432\u0430 \u043D\u0430\u0434\u0442\u043E \u043A\u043E\u0440\u043E\u0442\u043A\u0430 \u2014 \u0445\u043E\u0447\u0430 \u0431 2 \u0441\u0438\u043C\u0432\u043E\u043B\u0438.";
  const pageType = text3(row.pageType);
  if (!pageType) errors.pageType = "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F.";
  else if (!isKnownPageType(pageType)) errors.pageType = "\u041D\u0435\u0432\u0456\u0434\u043E\u043C\u0438\u0439 \u0442\u0438\u043F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438.";
  const pageId = text3(row.pageId);
  if (!pageId) errors.pageId = "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F.";
  const slotKey = text3(row.slotKey);
  const slot = (Array.isArray(slots) ? slots : []).find(
    (candidate) => candidate && (candidate.key === slotKey || candidate.id === slotKey)
  );
  if (!slotKey) errors.slotKey = "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435.";
  else if (Array.isArray(slots) && slots.length && !slot) {
    errors.slotKey = "\u0422\u0430\u043A\u043E\u0433\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043D\u0435\u043C\u0430\u0454 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456.";
  } else if (slot && pageType) {
    const kinds = Array.isArray(slot.pageTypes) ? slot.pageTypes : [slot.pageType].filter(Boolean);
    if (!kinds.includes("global") && !kinds.includes(pageType)) {
      errors.slotKey = "\u0426\u0435 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u0441\u0442\u043E\u0457\u0442\u044C \u043D\u0430 \u0432\u0438\u0431\u0440\u0430\u043D\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u2014 \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0435.";
    }
    if (slot.status === "disabled") {
      warnings.slotKey = "\u041C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0432 \u043F\u0430\u043D\u0435\u043B\u0456 \u2014 \u0431\u0430\u043D\u0435\u0440 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043F\u0456\u0441\u043B\u044F \u0439\u043E\u0433\u043E \u0432\u0432\u0456\u043C\u043A\u043D\u0435\u043D\u043D\u044F.";
    }
  }
  if (slot) {
    const placeSize = slotSizeOf(slot);
    const missing = !Number(placeSize?.width) || !Number(placeSize?.height);
    if (missing) {
      errors.size = "\u0414\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E \u0440\u043E\u0437\u043C\u0456\u0440 \u0431\u0430\u043D\u0435\u0440\u0430. \u0417\u0430\u0434\u0430\u0439\u0442\u0435 \u0448\u0438\u0440\u0438\u043D\u0443 \u0439 \u0432\u0438\u0441\u043E\u0442\u0443 \u0443 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB \u2014 \u0443 \u043A\u0430\u0440\u0442\u0446\u0456 \u0431\u0430\u043D\u0435\u0440\u0430 \u0440\u043E\u0437\u043C\u0456\u0440 \u043D\u0435 \u0432\u0432\u043E\u0434\u0438\u0442\u044C\u0441\u044F.";
    } else if (!slotSizeIsSet(slot)) {
      const sentence = `\u0412\u043B\u0430\u0441\u043D\u0438\u0439 \u0440\u043E\u0437\u043C\u0456\u0440 \u0446\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E \u2014 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u043E \u0442\u0438\u043F\u043E\u0432\u0438\u0439 \u0440\u043E\u0437\u043C\u0456\u0440 \u043C\u0430\u043A\u0435\u0442\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438, ${placeSize.width} \xD7 ${placeSize.height} px. \u0417\u0430\u0434\u0430\u0439\u0442\u0435 \u0439\u043E\u0433\u043E \u0443 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB.`;
      if (publish) errors.size = `${sentence} \u0411\u0435\u0437 \u0446\u044C\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F.`;
      else warnings.size = sentence;
    }
  }
  if (publish && slotKey) {
    const key = text3(selfId) || text3(row.id);
    const mine = key ? (Array.isArray(siblings) ? siblings : []).find((one) => String(one?.id) === key) : null;
    const holder = placeHolder({ ...row, slotKey }, siblings, { now, selfId: key });
    const alreadyDrawn = Boolean(mine) && isBannerLive(mine, now) && Boolean(holder) && bannerOutranks(mine, holder);
    if (holder && !alreadyDrawn) {
      warnings.slotKey = [warnings.slotKey, placeTakenMessage(holder)].filter(Boolean).join(" ");
    }
  }
  const imageUrl = text3(row.imageUrl);
  if (publish && !imageUrl) errors.imageUrl = "\u0414\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430.";
  if (imageUrl) {
    const referenceProblem = imageRefProblem(imageUrl);
    if (referenceProblem) errors.imageUrl = referenceProblem;
  }
  const hrefRaw = text3(row.href);
  const linkProblem = hrefProblem(hrefRaw);
  if (linkProblem) errors.href = linkProblem;
  else if (publish && !hrefRaw) {
    errors.href = "\u0414\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0432\u043A\u0430\u0436\u0456\u0442\u044C \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u2014 \u043A\u0443\u0434\u0438 \u043F\u0435\u0440\u0435\u0439\u0434\u0435 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447 \u043F\u0456\u0441\u043B\u044F \u043D\u0430\u0442\u0438\u0441\u043A\u0430\u043D\u043D\u044F.";
  }
  const price = Number(row.price);
  if (row.price !== "" && row.price != null && !Number.isFinite(price)) {
    errors.price = "\u0412\u0430\u0440\u0442\u0456\u0441\u0442\u044C \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u0447\u0438\u0441\u043B\u043E\u043C.";
  } else if (Number.isFinite(price) && price < 0) {
    errors.price = "\u0412\u0430\u0440\u0442\u0456\u0441\u0442\u044C \u043D\u0435 \u043C\u043E\u0436\u0435 \u0431\u0443\u0442\u0438 \u0432\u0456\u0434\u2019\u0454\u043C\u043D\u043E\u044E.";
  }
  let termDays = 0;
  const termRaw = row.termDays;
  if (termRaw !== "" && termRaw != null) {
    const parsed = Math.round(Number(termRaw));
    if (!Number.isFinite(parsed)) {
      errors.termDays = "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u0447\u0438\u0441\u043B\u043E\u043C \u0434\u043D\u0456\u0432.";
    } else if (parsed < 0) {
      errors.termDays = "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043D\u0435 \u043C\u043E\u0436\u0435 \u0431\u0443\u0442\u0438 \u0432\u0456\u0434\u2019\u0454\u043C\u043D\u0438\u043C.";
    } else if (parsed > BANNER_TERM_MAX_DAYS) {
      errors.termDays = `\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043D\u0435 \u043C\u043E\u0436\u0435 \u0431\u0443\u0442\u0438 \u0434\u043E\u0432\u0448\u0438\u043C \u0437\u0430 ${BANNER_TERM_MAX_DAYS} \u0434\u043D\u0456\u0432.`;
    } else {
      termDays = parsed;
    }
  }
  const start = parseMoment(row.startsAt);
  const end = parseMoment(row.endsAt, { end: true });
  if (text3(row.startsAt) && !Number.isFinite(start)) errors.startsAt = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0434\u0430\u0442\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443.";
  if (text3(row.endsAt) && !Number.isFinite(end)) errors.endsAt = "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F.";
  if (Number.isFinite(start) && Number.isFinite(end) && end <= start) {
    errors.endsAt = "\u0414\u0430\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 \u043F\u0456\u0437\u043D\u0456\u0448\u0435 \u0437\u0430 \u0434\u0430\u0442\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443.";
  }
  if (publish && Number.isFinite(end) && end < now) {
    errors.endsAt = "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0432\u0436\u0435 \u043C\u0438\u043D\u0443\u0432 \u2014 \u0437\u043C\u0456\u043D\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F, \u0449\u043E\u0431 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438.";
  }
  const width = Number(row.imageWidth) || 0;
  const narrowWarning = imageWidthWarning(width, settings);
  if (publish && narrowWarning) warnings.imageUrl = narrowWarning;
  const fit = bannerFitWarning({ imageWidth: row.imageWidth, imageHeight: row.imageHeight }, slot);
  if (fit.level === "warn") warnings.fit = fit.message;
  const ok = Object.keys(errors).length === 0;
  return {
    ok,
    errors,
    warnings,
    value: {
      title,
      pageId,
      pageType,
      pagePath: text3(row.pagePath),
      // The page's own name and the branch it sits in, as the picker printed
      // them. Stored beside the address so the banner can always say WHERE it
      // stands in words a person reads, even if the page list changes later.
      pageLabel: text3(row.pageLabel),
      parentCategoryLabel: text3(row.parentCategoryLabel),
      slotKey,
      imageUrl,
      imageWidth: width || void 0,
      imageHeight: Number(row.imageHeight) || void 0,
      avgColor: text3(row.avgColor),
      href: bannerHref(hrefRaw),
      price: Number.isFinite(price) && price > 0 ? price : 0,
      // The period the price is asked for. `0` means «looking at the dates
      // instead» — the pricing module derives it from the two moments then.
      termDays,
      startsAt: normalizeMomentInput(row.startsAt),
      endsAt: normalizeMomentInput(row.endsAt),
      sortOrder: Number(row.sortOrder) || 0,
      note: text3(row.note)
    }
  };
}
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
var bannerActionLabel = (action) => BANNER_ACTIONS.find((item) => item.id === text3(action))?.label || text3(action);
function bannerAvailableActions(raw = {}, now = Date.now(), derivedStatus = "") {
  if (bannerIsArchived(raw)) return [];
  const status = text3(derivedStatus) || bannerStatus(raw, now);
  if (status === BANNER_STATUS.DRAFT) return ["prepare", "publish"];
  if (status === BANNER_STATUS.READY) return ["publish"];
  if (status === BANNER_STATUS.PAUSED) return ["resume", "unpublish"];
  if (status === BANNER_STATUS.UNPUBLISHED) return ["publish"];
  if (status === BANNER_STATUS.EXPIRED) return ["publish", "unpublish"];
  return ["pause", "unpublish"];
}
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
function positiveNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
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
var WARN_TEXT = "mt-1 rounded-md border border-warn/40 bg-warn/10 px-2 py-1 text-[10.5px] font-semibold leading-snug text-champagne";
var NOTE_TEXT = "mt-1 rounded-md border border-line-dark bg-graphite/60 px-2 py-1 text-[10px] leading-snug text-pewter";
var fieldClass = (bad) => bad ? `${FIELD} ${FIELD_BAD}` : FIELD;
var CHIP = "inline-flex shrink-0 items-center gap-1 rounded-full border px-1.5 py-[2px] text-[9.5px] font-bold uppercase tracking-[0.08em]";
var CHIP_GOLD = `${CHIP} border-gold/50 bg-gold/10 text-gold`;
var CHIP_QUIET = `${CHIP} border-line-dark bg-graphite text-pewter`;
var CHIP_OFF = `${CHIP} border-line-dark bg-graphite/60 text-pewter/70`;
var TAB = "inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition";
var TAB_ON = `${TAB} border-gold/60 bg-gold/15 text-gold`;
var TAB_OFF = `${TAB} border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne`;
var BTN_GOLD = "inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-champagne via-gold to-primary px-3 py-1.5 text-[11.5px] font-extrabold text-dark shadow-sm shadow-gold/20 transition hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50";
var BTN_DARK = "inline-flex items-center justify-center gap-1.5 rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-[11px] font-bold text-white transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-not-allowed disabled:opacity-50";
var BTN_GHOST = "inline-flex items-center gap-1 rounded-lg border border-line-dark px-2 py-1 text-[10.5px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne disabled:cursor-not-allowed disabled:opacity-50";
var ROW = "relative w-full border-b border-line-dark/70 px-2.5 py-1.5 text-left transition-colors last:border-b-0";
var ROW_ON = `${ROW} bg-gold/[0.09]`;
var ROW_OFF = `${ROW} hover:bg-graphite/70`;
var ROW_CLOSED = `${ROW} cursor-not-allowed opacity-55`;
function messageOf(bag, key) {
  if (!bag || !key) return "";
  if (typeof bag === "string") return bag;
  return String(bag[key] || "").trim();
}
function problemsCount(errors = {}) {
  return Object.keys(errors || {}).filter((key) => Boolean(messageOf(errors, key))).length;
}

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
function durationLabel(days) {
  const value = Math.max(0, Math.round(Number(days) || 0));
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return `${value} \u0434\u0435\u043D\u044C`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} \u0434\u043D\u0456`;
  return `${value} \u0434\u043D\u0456\u0432`;
}

// src/lib/promotionPricing.js
var PRICING_CURRENCY = "UAH";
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
var tariffsFor = (state, code) => (Array.isArray(state?.tariffs) ? state.tariffs : []).filter((tariff) => tariff.serviceCode === String(code)).sort((a, b) => a.days - b.days);
var activeTariffsFor = (state, code) => tariffsFor(state, code).filter((tariff) => tariff.active);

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

// src/lib/bannerPublishGate.js
var text5 = (value) => value == null ? "" : String(value).trim();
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
function gatePageText(row = {}) {
  const label = text5(row?.pageLabel);
  const parent = text5(row?.parentCategoryLabel);
  if (label || parent) return [parent, label].filter(Boolean).join(" \xB7 ");
  const path = text5(row?.pagePath);
  if (path) return path;
  const family = isFamilyPageId(row?.pageId) ? familyPageType(row.pageId) : "";
  return family ? `\u0423\u0441\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0442\u0438\u043F\u0443 \xAB${pageTypeLabel(family)}\xBB` : "";
}
function gateFileName(url) {
  const raw = text5(url);
  if (!raw) return "";
  const clean3 = raw.split("?")[0].split("#")[0];
  const parts = clean3.split("/");
  return parts[parts.length - 1] || clean3;
}
function amountOf(row = {}, quote = null) {
  const quoted = Number(quote?.final ?? quote?.amount ?? quote?.total);
  if (Number.isFinite(quoted) && quoted > 0) return Math.round(quoted);
  const stored = Math.max(
    Number(row?.priceFinal) || 0,
    Number(row?.price) || 0,
    Number(row?.priceOverride) || 0
  );
  return Number.isFinite(stored) && stored > 0 ? Math.round(stored) : 0;
}
function publishGate(row = {}, options = {}) {
  const source = row && typeof row === "object" ? row : {};
  const {
    slots = [],
    settings = null,
    now = Date.now(),
    siblings = [],
    selfId = "",
    imageExists = null,
    quote = null,
    pageText = "",
    pictureName = ""
  } = options;
  const places = Array.isArray(slots) ? slots : [];
  const stored = Array.isArray(siblings) ? siblings : [];
  const common = {
    slots: places,
    settings: formSettings(settings || null),
    now,
    siblings: stored,
    selfId: text5(selfId)
  };
  const strict = validateBannerDraft(source, { ...common, publish: true });
  const relaxed = validateBannerDraft(source, { ...common, publish: false });
  const errors = strict.errors || {};
  const warnings = strict.warnings || {};
  const draftErrors = relaxed.errors || {};
  const slotKey = text5(source.slotKey || source.slot);
  const slot = places.find((candidate) => candidate && (candidate.key === slotKey || candidate.id === slotKey)) || null;
  const size = slot ? slotSizeOf(slot) : { width: 0, height: 0 };
  const placeSizeLabel = Number(size?.width) > 0 && Number(size?.height) > 0 ? `${Math.round(Number(size.width))} \xD7 ${Math.round(Number(size.height))} px` : "\u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u0438\u0439";
  const imageUrl = text5(source.imageUrl);
  let imageProblem = errors.imageUrl || "";
  if (!imageProblem && imageUrl && typeof imageExists === "function" && !imageExists(imageUrl)) {
    imageProblem = "\u0424\u0430\u0439\u043B \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u043D\u0430 \u0441\u0435\u0440\u0432\u0435\u0440\u0456 \u2014 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0442\u0435 \u0439\u043E\u0433\u043E \u0449\u0435 \u0440\u0430\u0437.";
  }
  const fit = bannerFitWarning(
    { imageWidth: source.imageWidth, imageHeight: source.imageHeight },
    slot
  );
  const pictureLabel = text5(pictureName) || gateFileName(imageUrl);
  const pixels = Number(source.imageWidth) > 0 && Number(source.imageHeight) > 0 ? `${Math.round(Number(source.imageWidth))} \xD7 ${Math.round(Number(source.imageHeight))} px` : "";
  const amount = amountOf(source, quote);
  const amountLabel = amount > 0 ? text5(quote?.finalLabel) || priceLabel(amount) : "";
  const priceProblem = errors.price || (amount > 0 ? "" : "\u0412\u0430\u0440\u0442\u0456\u0441\u0442\u044C \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u0430 \u2014 \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u0440\u043E\u043A \u0456\u0437 \u043F\u0440\u0430\u0439\u0441\u0430 \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0438\xBB \u0430\u0431\u043E \u0432\u043A\u0430\u0436\u0456\u0442\u044C \u0456\u043D\u0434\u0438\u0432\u0456\u0434\u0443\u0430\u043B\u044C\u043D\u0443 \u0441\u0443\u043C\u0443.");
  const priceHint = !priceProblem ? quote?.hasDiscount ? `\u0411\u0430\u0437\u043E\u0432\u0430 ${text5(quote.baseLabel)}, \u0437\u043D\u0438\u0436\u043A\u0430 ${text5(quote.discountLabel)}.` : text5(quote?.source) === "manual" || text5(source.priceSource) === "manual" ? "\u0406\u043D\u0434\u0438\u0432\u0456\u0434\u0443\u0430\u043B\u044C\u043D\u0430 \u0441\u0443\u043C\u0430 \u2014 \u0432\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0430 \u0432\u0440\u0443\u0447\u043D\u0443." : "\u0421\u0443\u043C\u0430 \u0432\u0437\u044F\u0442\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0430 \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0438\xBB." : "";
  const hasDates = Boolean(text5(source.startsAt) || text5(source.endsAt));
  const periodProblem = errors.startsAt || errors.endsAt || "";
  const periodHint = periodProblem ? "" : hasDates ? "\u0414\u043E \u0434\u0430\u0442\u0438 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0432\u0438\u0434\u043D\u043E, \u043F\u0456\u0441\u043B\u044F \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0432\u0456\u043D \u0437\u043D\u0438\u043A\u0430\u0454 \u0441\u0430\u043C." : "\u0411\u0435\u0437 \u0434\u0430\u0442: \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438\u043C\u0435\u0442\u044C\u0441\u044F, \u0434\u043E\u043A\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0456\u043C\u0443\u0442\u044C.";
  const rows = [
    {
      key: "title",
      label: CHECK_META.title.label,
      genitive: CHECK_META.title.genitive,
      fields: CHECK_META.title.fields,
      value: text5(source.title) || "\u043D\u0435 \u0437\u0430\u043F\u043E\u0432\u043D\u0435\u043D\u0430",
      ok: !errors.title,
      message: errors.title || "",
      hint: ""
    },
    {
      key: "page",
      label: CHECK_META.page.label,
      genitive: CHECK_META.page.genitive,
      fields: CHECK_META.page.fields,
      value: text5(pageText) || gatePageText(source) || "\u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u0430",
      ok: !(errors.pageId || errors.pageType),
      message: errors.pageId || errors.pageType || "",
      hint: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0441\u0430\u0439\u0442\u0443, \u043D\u0430 \u044F\u043A\u0456\u0439 \u0441\u0442\u043E\u044F\u0442\u0438\u043C\u0435 \u0441\u043C\u0443\u0433\u0430."
    },
    {
      key: "place",
      label: CHECK_META.place.label,
      genitive: CHECK_META.place.genitive,
      fields: CHECK_META.place.fields,
      value: slot ? [slot.name, text5(slot.positionLabel)].filter(Boolean).join(" \xB7 ") : "\u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u0435",
      ok: !errors.slotKey,
      message: errors.slotKey || "",
      // «Зайнято» and «вимкнено» are not refusals: the banner queues behind the
      // strip that stands there, or waits for the place to be switched on.
      hint: errors.slotKey ? "" : warnings.slotKey || ""
    },
    {
      key: "size",
      label: CHECK_META.size.label,
      genitive: CHECK_META.size.genitive,
      fields: CHECK_META.size.fields,
      value: placeSizeLabel,
      ok: !errors.size,
      message: errors.size || "",
      hint: errors.size ? "" : warnings.size || (slot && !slotSizeIsSet(slot) ? "\u0420\u043E\u0437\u043C\u0456\u0440 \u0437\u0430\u0434\u0430\u0454\u0442\u044C\u0441\u044F \u0443 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB." : "\u0420\u043E\u0437\u043C\u0456\u0440 \u0443\u0441\u043F\u0430\u0434\u043A\u043E\u0432\u0430\u043D\u043E \u0432\u0456\u0434 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F.")
    },
    {
      key: "image",
      label: CHECK_META.image.label,
      genitive: CHECK_META.image.genitive,
      fields: CHECK_META.image.fields,
      value: pictureLabel ? [pictureLabel, pixels].filter(Boolean).join(" \xB7 ") : "\u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0435",
      ok: !imageProblem,
      message: imageProblem,
      hint: imageProblem ? "" : warnings.imageUrl || (fit.level === "warn" ? fit.message : "")
    },
    {
      key: "link",
      label: CHECK_META.link.label,
      genitive: CHECK_META.link.genitive,
      fields: CHECK_META.link.fields,
      value: text5(source.href) || "\u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u0435",
      ok: !errors.href,
      message: errors.href || "",
      hint: errors.href ? "" : "\u041A\u0443\u0434\u0438 \u043F\u0435\u0440\u0435\u0439\u0434\u0435 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447 \u043F\u0456\u0441\u043B\u044F \u043D\u0430\u0442\u0438\u0441\u043A\u0430\u043D\u043D\u044F."
    },
    {
      key: "period",
      label: CHECK_META.period.label,
      genitive: CHECK_META.period.genitive,
      fields: CHECK_META.period.fields,
      value: scheduleLabel(source),
      ok: !periodProblem,
      message: periodProblem,
      hint: periodHint
    },
    {
      key: "price",
      label: CHECK_META.price.label,
      genitive: CHECK_META.price.genitive,
      fields: CHECK_META.price.fields,
      value: amountLabel || "\u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u0430",
      ok: !priceProblem,
      message: priceProblem,
      hint: priceHint,
      amount
    }
  ].map((entry) => {
    const draftProblem = entry.fields.map((field) => draftErrors[field]).find(Boolean) || "";
    return {
      ...entry,
      id: entry.key,
      required: true,
      blocksDraft: Boolean(draftProblem),
      draftMessage: draftProblem
    };
  });
  const blockers = rows.filter((row2) => row2.required && !row2.ok);
  const missing = blockers.map((row2) => row2.genitive);
  const draftBlockers = rows.filter((row2) => row2.blocksDraft);
  const draftMissing = draftBlockers.map((row2) => row2.genitive);
  const required = rows.filter((row2) => row2.required).length;
  const done = rows.filter((row2) => row2.required && row2.ok).length;
  return {
    ok: blockers.length === 0,
    ready: blockers.length === 0,
    validatedAt: new Date(now).toISOString(),
    at: now,
    status: bannerStatus(source, now),
    rows,
    checks: rows,
    blockers,
    missing,
    blockerKeys: blockers.map((row2) => row2.key),
    required,
    done,
    summary: blockers.length ? `\u0414\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0431\u0440\u0430\u043A\u0443\u0454: ${missing.join(", ")}.` : "\u0423\u0441\u0435, \u0449\u043E \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u043E \u0434\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457, \u043D\u0430 \u043C\u0456\u0441\u0446\u0456.",
    draftReady: draftBlockers.length === 0,
    draftBlockers,
    draftMissing,
    draftSummary: draftBlockers.length ? `\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043D\u0435 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438, \u0434\u043E\u043A\u0438 \u043D\u0435\u043C\u0430\u0454: ${draftMissing.join(", ")}.` : "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u043C\u043E\u0436\u043D\u0430 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u2014 \u0440\u0435\u0448\u0442\u0430 \u043F\u043E\u043B\u0456\u0432 \u0441\u0442\u0430\u043D\u0435 \u0432 \u043F\u0440\u0438\u0433\u043E\u0434\u0456 \u0434\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457.",
    amount,
    // The raw validator answers travel with the checklist: the form puts each
    // sentence under its own input, and the server returns them in `errors`.
    errors,
    warnings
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
var AD_PROMOTION_STATUS = {
  scheduled: "\u0417\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u0430",
  active: "\u0414\u0456\u0454",
  paused: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u0430",
  ended: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u0430"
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
function toIsoMoment(value) {
  const raw = clean2(value);
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2})?$/.test(raw)) return kyivLocalToIso(raw);
  const date = new Date(raw);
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
var promoEndsLabel = (value) => {
  const label = formatKyivDateTime2(value);
  return label ? `\u0434\u043E ${label}` : "";
};
var uniqueStrings = (values) => {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const value of Array.isArray(values) ? values : []) {
    const text14 = clean2(value);
    if (!text14 || seen.has(text14)) continue;
    seen.add(text14);
    out.push(text14);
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
function normalizeAdPromotion(row = {}) {
  const serviceKey = clean2(row.serviceKey ?? row.service ?? row.code);
  const def = pricingServiceDef(serviceKey);
  if (!def) return null;
  const discountType = row.discountType === "fixed" ? "fixed" : "percent";
  const rawValue = Math.round(Number(row.discountValue ?? row.discount ?? 0));
  if (!Number.isFinite(rawValue) || rawValue <= 0) return null;
  const ceiling = discountType === "percent" ? AD_PROMOTION_MAX_PERCENT : AD_PROMOTION_MAX_FIXED;
  const discountValue = Math.min(ceiling, rawValue);
  const startsAt = toIsoMoment(row.startsAt ?? row.startAt ?? row.from);
  const endsAt = toIsoMoment(row.endsAt ?? row.endAt ?? row.to);
  if (!startsAt || !endsAt) return null;
  if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) return null;
  const planIds = uniqueStrings(row.planIds).filter((id) => {
    const [code, days2] = String(id).split("-");
    return code === def.code && normalizeDays(days2) > 0;
  });
  const days = uniqueDays(
    Array.isArray(row.days) && row.days.length ? row.days : planIds.map((id) => Number(String(id).split("-").pop()))
  );
  const status = ["scheduled", "active", "paused", "ended"].includes(row.status) ? row.status : "scheduled";
  return {
    id: clean2(row.id),
    serviceKey: def.code,
    serviceLabel: def.label,
    serviceShortLabel: def.shortLabel,
    title: clean2(row.title) || `${def.label}: \u0430\u043A\u0446\u0456\u044F`,
    discountType,
    discountValue,
    planIds,
    days,
    startsAt,
    endsAt,
    timezone: AD_PROMOTION_TIMEZONE,
    status,
    endedEarly: row.endedEarly === true,
    endedAt: toIsoMoment(row.endedAt) || "",
    note: clean2(row.note),
    createdBy: clean2(row.createdBy) || "admin",
    createdAt: toIsoMoment(row.createdAt) || "",
    updatedAt: toIsoMoment(row.updatedAt) || ""
  };
}
function normalizeAdPromotions(rows) {
  const byId = /* @__PURE__ */ new Map();
  for (const row of Array.isArray(rows) ? rows : []) {
    const promotion = normalizeAdPromotion(row);
    if (!promotion) continue;
    if (!promotion.id) promotion.id = `${promotion.serviceKey}-${promotion.startsAt}`;
    byId.set(promotion.id, promotion);
  }
  return [...byId.values()].sort(
    (a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || a.id.localeCompare(b.id)
  );
}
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

// src/lib/bannerLifecycle.js
var text6 = (value) => value == null ? "" : String(value).trim();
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
  const startsAt = text6(row?.startsAt);
  const endsAt = text6(row?.endsAt);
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
    orderId: text6(order.id),
    orderNumber: text6(order.orderNumber || order.number),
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
    orderId: text6(stamped.orderId),
    orderNumber: text6(stamped.orderNumber),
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
  const activatedFor = text6(stored.activatedFor);
  const completedFor = text6(stored.completedFor);
  const expiredFor = text6(source.expiredFor);
  const legacyCompleted = !completedFor && source.expiredRecorded === true && (expiredFor ? expiredFor === effective.endKey : effective.hasEnd && now > effective.endMs);
  const activated = Boolean(activatedFor) && activatedFor === effective.startKey;
  const completed = Boolean(completedFor) && completedFor === effective.endKey || legacyCompleted;
  const next = nextTransitionOf({ status, window: window2, effective, now });
  return {
    id: text6(source.id),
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
      action: text6(stored.lastTransitionAction),
      at: text6(stored.lastTransitionAt),
      source: text6(stored.derivationSource)
    },
    activatedAt: text6(stored.activatedAt),
    completedAt: text6(stored.completedAt),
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
  const list2 = [{ ...ARCHIVE_META[archived ? "restore" : "archive"], primary: false, safe: true }];
  if (!archived && row?.canDelete) list2.push({ ...ARCHIVE_META.delete, primary: false, safe: true });
  return list2;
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
function actionNotice(action, row, now = Date.now()) {
  const id = String(action || "").trim();
  const status = row ? bannerStatus(row, now) : "";
  const schedule = row ? scheduleLabel(row) : "";
  if (id === "prepare") {
    const when = String(row?.preparedAt || "").trim();
    const at = when ? formatMoment(when) : "";
    const checked = at ? `\u0413\u043E\u0442\u043E\u0432\u043D\u0456\u0441\u0442\u044C \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E ${at}` : "\u0413\u043E\u0442\u043E\u0432\u043D\u0456\u0441\u0442\u044C \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E";
    if (status === "ready") return `${checked}. \u0411\u0430\u043D\u0435\u0440 \u043F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u043E \xAB\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457\xBB \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u0449\u0435 \u043D\u0435\u043C\u0430\u0454: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043A\u043D\u043E\u043F\u043A\u0438 \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB.`;
    if (status === "active" || status === "scheduled") {
      return `${checked}. \u0411\u0430\u043D\u0435\u0440 \u0443\u0436\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E \u2014 \u0439\u043E\u0433\u043E \u0441\u0442\u0430\u043D \u0432\u0438\u0437\u043D\u0430\u0447\u0430\u044E\u0442\u044C \u0441\u0442\u0440\u043E\u043A\u0438 \u043F\u043E\u043A\u0430\u0437\u0443 (${schedule}).`;
    }
    return `${checked}. \u0421\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430 \u2014 ${bannerStatusLabel(status).toLowerCase()}.`;
  }
  if (id === "publish" || id === "resume") {
    if (status === "active") return `\u0411\u0430\u043D\u0435\u0440 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E \u2014 \u0432\u0456\u043D \u0443\u0436\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 (${schedule}).`;
    if (status === "scheduled") {
      return `\u0411\u0430\u043D\u0435\u0440 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E, \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F ${schedule.replace(/^з /, "")}. \u0414\u043E \u0442\u0456\u0454\u0457 \u0434\u0430\u0442\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0434\u043D\u043E.`;
    }
    if (status === "expired") {
      return "\u0411\u0430\u043D\u0435\u0440 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E, \u0430\u043B\u0435 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0432\u0436\u0435 \u043C\u0438\u043D\u0443\u0432 \u2014 \u043F\u043E\u0441\u0442\u0430\u0432\u0442\u0435 \u043D\u043E\u0432\u0443 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F.";
    }
    return "\u0411\u0430\u043D\u0435\u0440 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E.";
  }
  if (id === "pause") {
    return "\u0411\u0430\u043D\u0435\u0440 \u043F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0434\u043D\u043E. \u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043D\u0435 \u0432\u0438\u0442\u0440\u0430\u0447\u0430\u0454\u0442\u044C\u0441\u044F.";
  }
  if (id === "unpublish") return "\u0411\u0430\u043D\u0435\u0440 \u0437\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457. \u0414\u0430\u043D\u0456 \u0439 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456.";
  if (id === "archive") {
    return "\u0411\u0430\u043D\u0435\u0440 \u043F\u0440\u0438\u0431\u0440\u0430\u043D\u043E \u0432 \u0430\u0440\u0445\u0456\u0432 \u2014 \u0437\u0456 \u0441\u043F\u0438\u0441\u043A\u0443 \u0439 \u0437 \u0441\u0430\u0439\u0442\u0443. \u0414\u0430\u043D\u0456, \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F, \u043E\u043F\u043B\u0430\u0442\u0430 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456; \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u043C\u043E\u0436\u043D\u0430 \u0437 \u0444\u0456\u043B\u044C\u0442\u0440\u0430 \xAB\u0412 \u0430\u0440\u0445\u0456\u0432\u0456\xBB.";
  }
  if (id === "restore") {
    return "\u0411\u0430\u043D\u0435\u0440 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u043E \u0437 \u0430\u0440\u0445\u0456\u0432\u0443 \u2014 \u0432\u0456\u043D \u0437\u043D\u043E\u0432\u0443 \u0443 \u0441\u043F\u0438\u0441\u043A\u0443, \u0456 \u0441\u0430\u0439\u0442 \u043F\u043E\u043A\u0430\u0437\u0443\u0454 \u0439\u043E\u0433\u043E \u0437\u0430 \u0439\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0430\u043C\u0438.";
  }
  if (id === "delete") return "\u0411\u0430\u043D\u0435\u0440 \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E \u043D\u0430\u0437\u0430\u0432\u0436\u0434\u0438.";
  return "\u0413\u043E\u0442\u043E\u0432\u043E.";
}
function historyValue(field, value) {
  const raw = value == null ? "" : value;
  const text14 = String(raw).trim();
  const key = String(field || "");
  if (key === "startsAt" || key === "endsAt") {
    const ms = parseMoment(raw, { end: key === "endsAt" });
    return Number.isFinite(ms) ? formatMoment(raw) : "\u0431\u0435\u0437 \u0434\u0430\u0442\u0438";
  }
  if (key === "price") {
    const price = Number(raw) || 0;
    return price > 0 ? `${price.toLocaleString("uk-UA")} \u20B4` : "\u0431\u0435\u0437 \u0432\u0430\u0440\u0442\u043E\u0441\u0442\u0456";
  }
  if (key === "imageUrl") return text14 ? "\u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" : "\u0431\u0435\u0437 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F";
  if (text14 === "true") return "\u0442\u0430\u043A";
  if (text14 === "false") return "\u043D\u0456";
  return text14 || "\u2014";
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
  if (action === "prepare") return "gold";
  if (action === "pause") return "warn";
  if (action === "unpublish" || action === "expired") return "danger";
  return "neutral";
}

// src/features/admin/bannerAds/BannerStateBar.jsx
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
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
  return /* @__PURE__ */ jsxs2(
    "section",
    {
      "aria-label": `\u0421\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430: ${bannerStatusLabel(state.status)}`,
      className: "flex flex-wrap items-center gap-1.5 rounded-xl border border-line-dark bg-graphite px-2.5 py-1.5",
      children: [
        /* @__PURE__ */ jsx2("p", { className: `${EYEBROW} mr-0.5`, children: "\u0421\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430" }),
        /* @__PURE__ */ jsxs2(
          "span",
          {
            title: state.hint,
            "data-status": state.status,
            className: `inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10px] font-extrabold uppercase tracking-[0.1em] ${PILL[state.tone] || PILL.neutral}`,
            children: [
              /* @__PURE__ */ jsx2("span", { "aria-hidden": "true", className: "h-1 w-1 rounded-full bg-current" }),
              state.label
            ]
          }
        ),
        prepare ? /* @__PURE__ */ jsx2(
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
        [...moves.filter((meta) => meta.id !== "prepare"), ...restores].map((meta) => /* @__PURE__ */ jsx2(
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
        /* @__PURE__ */ jsx2(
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
        /* @__PURE__ */ jsxs2("p", { className: "ml-auto min-w-0 text-right text-[10.5px] leading-snug text-pewter", children: [
          note,
          note !== state.schedule ? /* @__PURE__ */ jsx2("span", { className: "block text-[10px] text-pewter/80", children: state.schedule }) : null
        ] }),
        automation ? /* @__PURE__ */ jsxs2("div", { className: "flex w-full basis-full flex-wrap items-center gap-1.5 border-t border-line-dark/70 pt-1.5", children: [
          /* @__PURE__ */ jsx2(
            "span",
            {
              "aria-hidden": "true",
              className: `h-1.5 w-1.5 shrink-0 rounded-full ${DOT[automation.tone] || DOT.neutral}`
            }
          ),
          /* @__PURE__ */ jsx2("span", { "aria-hidden": "true", className: `${EYEBROW} shrink-0`, children: "\u0410\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430" }),
          /* @__PURE__ */ jsx2(
            "p",
            {
              "data-automation": automation.tone,
              title: automation.hint || "",
              className: `min-w-0 flex-1 text-[10.5px] leading-snug ${automation.tone === "danger" ? "font-semibold text-danger/90" : automation.tone === "warn" ? "font-semibold text-champagne" : automation.tone === "buy" ? "font-semibold text-white/90" : "text-pewter"}`,
              children: automation.text
            }
          ),
          automation.last ? /* @__PURE__ */ jsx2(
            "span",
            {
              title: "\u041E\u0441\u0442\u0430\u043D\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0445\u0456\u0434, \u044F\u043A\u0438\u0439 \u0437\u0430\u043F\u0438\u0441\u0430\u043B\u0430 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u043A\u0430. \u0423\u0441\u044F \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u2014 \u0443 \xAB\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u043C\u0456\u043D\xBB.",
              className: "shrink-0 text-[10px] text-pewter/80",
              children: automation.last
            }
          ) : null,
          onTick ? /* @__PURE__ */ jsx2(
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

// src/features/admin/bannerAds/BannerFormPanel.jsx
import { useCallback as useCallback3, useEffect as useEffect5, useMemo as useMemo5, useState as useState7 } from "react";
import { Link as Link3, useNavigate } from "react-router-dom";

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
async function rootCall(path, options = {}) {
  try {
    return await apiRequest(path, options);
  } catch (error) {
    throw normalizeError(error);
  }
}
var jsonBody = (body) => ({
  method: "POST",
  headers: { ...authHeader(), "Content-Type": "application/json" },
  body: JSON.stringify(body || {})
});
var loadBannerFormOptions = () => call("/options", { headers: authHeader() });
var listBanners = () => call("/banners", { headers: authHeader() });
var saveBanner = (input) => call("/banners", jsonBody(input));
var editBanner = (id, input) => call(`/banners/${encodeURIComponent(id)}`, {
  method: "PATCH",
  headers: { ...authHeader(), "Content-Type": "application/json" },
  body: JSON.stringify(input || {})
});
var actOnBanner = (id, action) => call(`/banners/${encodeURIComponent(id)}/actions/${encodeURIComponent(action)}`, {
  method: "POST",
  headers: { ...authHeader(), "Content-Type": "application/json" },
  body: "{}"
});
var loadBannerHistory = (id) => call(`/banners/${encodeURIComponent(id)}/history`, { headers: authHeader() });
var tickBannerLifecycle = () => rootCall("/banner-lifecycle/tick", {
  method: "POST",
  headers: { ...authHeader(), "Content-Type": "application/json" },
  body: "{}"
});
var loadBannerLifecycleStatus = () => rootCall("/banner-lifecycle/status", { headers: authHeader() });
async function uploadBannerImage(file) {
  const form = new FormData();
  form.append("file", file);
  let response;
  try {
    response = await fetch("/api/banner-form/image", {
      method: "POST",
      headers: authHeader(),
      body: form
    });
  } catch {
    throw new Error("\u041D\u0435\u043C\u0430\u0454 \u0437\u0432\u2019\u044F\u0437\u043A\u0443 \u0456\u0437 \u0441\u0435\u0440\u0432\u0435\u0440\u043E\u043C \u2014 \u0444\u0430\u0439\u043B \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E.");
  }
  const data = await response.json().catch(() => null);
  if (response.status === 401) {
    throw new Error("\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437.");
  }
  if (!response.ok || !data?.url) {
    throw new Error(data?.error || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u0430\u0439\u043B. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043C\u0435\u043D\u0448\u0438\u0439 \u0430\u0431\u043E \u0456\u043D\u0448\u043E\u0433\u043E \u0444\u043E\u0440\u043C\u0430\u0442\u0443.");
  }
  return {
    url: data.url,
    filename: data.filename || "",
    // The advertiser's own file name, cleaned by the server, and the weight it
    // reports — both printed back under the thumbnail.
    originalName: data.originalName || String(file.name || ""),
    mimeType: data.mimeType || "",
    size: Number(data.size) || Number(file.size) || 0,
    width: Number(data.width) || 0,
    height: Number(data.height) || 0
  };
}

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
  const clean3 = (value) => value.replace(/^\/+/, "").replace(/[:?=&]+/g, "-").replace(/\/+/g, "-").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").toLowerCase();
  return [clean3(base) || "home", clean3(query)].filter(Boolean).join("-");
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
  const clean3 = words(path);
  if (!clean3) return "home";
  if (clean3 === "/catalog") return "catalog";
  if (clean3.startsWith("/catalog")) return "catalog";
  if (clean3.startsWith("/seller/")) return "shop";
  if (clean3.startsWith("/sellers")) return "seller";
  if (clean3.startsWith("/jobs")) return "jobs";
  if (clean3.startsWith("/account") || clean3.startsWith("/payment") || clean3.startsWith("/cart") || clean3.startsWith("/checkout") || clean3.startsWith("/login") || clean3.startsWith("/register") || clean3.startsWith("/messages") || clean3.startsWith("/favorites")) {
    return "service";
  }
  if (clean3.includes("/:")) return "listing";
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
function pagesCountLabel(count) {
  const value = Math.abs(Number(count) || 0);
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return "\u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "\u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438";
  return "\u0441\u0442\u043E\u0440\u0456\u043D\u043E\u043A";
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
    hint: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443, \u043D\u0430 \u044F\u043A\u0438\u0445 \u043C\u043E\u0436\u0435 \u0441\u0442\u043E\u044F\u0442\u0438 \u0431\u0430\u043D\u0435\u0440",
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
  },
  {
    // THE MONEY THE SECTION ITSELF TAKES. A card, one switch and the journal of
    // who changed what — inside this section, not a sixth door in the sidebar:
    // «де стоїть банер», «скільки він коштує» and «куди переказати гроші» are
    // three questions about one purchase, so they live behind one door.
    // `bannerAds/BannerPaymentSettingsTab.jsx`.
    id: "payment",
    label: "\u041E\u043F\u043B\u0430\u0442\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0438",
    hint: "\u041D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438 \u0440\u0435\u043A\u043B\u0430\u043C\u0438: \u0440\u0435\u043A\u0432\u0456\u0437\u0438\u0442\u0438, \u043F\u0440\u0438\u0439\u043E\u043C \u043E\u043F\u043B\u0430\u0442\u0438, \u0436\u0443\u0440\u043D\u0430\u043B \u0437\u043C\u0456\u043D",
    icon: ICONS.card
  }
];
var BANNER_TAB_VIEWS = {
  banners: [
    {
      // FIRST, because the tab is called «Усі банери» and an owner opening it is
      // asking one question: «де мій банер і що з ним зараз?». The ledger of the
      // whole `adBanners` collection answers it in one compact table — every
      // banner, whatever made it (this form, the legacy home editor, a paid
      // order), with the four moves (publish · pause · resume · unpublish), an
      // «Редагувати» that opens this same form on `?id=<banner>`, and «Історія».
      // The other views below are narrower doors onto the SAME rows, kept
      // because they hold controls the owner already uses — they are no longer
      // the first thing the tab shows, so the panel never presents the same
      // banner twice in the same breath.
      // `scripts/banner-list-actions-check.mjs` and
      // `scripts/banner-publish-flow-check.mjs` read this screen.
      id: "list",
      label: "\u0421\u043F\u0438\u0441\u043E\u043A \u0431\u0430\u043D\u0435\u0440\u0456\u0432",
      hint: "\u0423\u0441\u0456 \u0431\u0430\u043D\u0435\u0440\u0438 \u0441\u0430\u0439\u0442\u0443: \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u044F, \u043F\u0430\u0443\u0437\u0430, \u0437\u043D\u044F\u0442\u0442\u044F \u0439 \u0456\u0441\u0442\u043E\u0440\u0456\u044F",
      icon: ICONS.journal
    },
    {
      // The legacy editor of the front page's paid bands. It writes the same
      // `adBanners` rows, so it is NOT a second list — it is the narrow screen
      // that also offers deletion and the front-page-only fields. Kept whole and
      // kept second: everything it can do, the list above now shows next to the
      // banner's state and history.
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
    },
    {
      // The banner form itself: page → place → one picture → link, price and
      // period → draft or publish (bannerAds/BannerFormPanel.jsx). It is a VIEW
      // of this tab rather than a fifth tab or a screen of its own, because a
      // banner is created from the list it will appear in.
      // `?id=<banner>` opens it on an existing banner for editing.
      id: "form",
      label: "\u041D\u043E\u0432\u0438\u0439 \u0431\u0430\u043D\u0435\u0440",
      hint: "\u0424\u043E\u0440\u043C\u0430: \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430, \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435, \u043E\u0434\u0438\u043D \u0444\u0430\u0439\u043B, \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443",
      icon: ICONS.banners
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
function bannerAdsPath(tabId, viewId = "") {
  const tab = bannerTabById(tabId) || BANNER_ADS_TABS[0];
  const views = bannerViewsOf(tab.id);
  const first = views[0]?.id || "";
  const view = views.some((one) => one.id === String(viewId || "")) ? String(viewId) : first;
  return view && view !== first ? `${BANNER_ADS_ROOT_PATH}/${tab.id}/${view}` : `${BANNER_ADS_ROOT_PATH}/${tab.id}`;
}

// src/features/admin/bannerAds/BannerPagePicker.jsx
import { useCallback, useEffect, useId, useMemo, useRef, useState as useState2 } from "react";

// src/features/admin/bannerSlots/pageTypeLabels.js
function typeFilterOptions(rows = [], { all = "\u0423\u0441\u0456 \u0442\u0438\u043F\u0438" } = {}) {
  const list2 = Array.isArray(rows) ? rows : [];
  return [
    { id: "all", label: all, hint: "\u041A\u043E\u0436\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0441\u0430\u0439\u0442\u0443", count: list2.length },
    ...PAGE_TYPES.map((type) => ({
      id: type.id,
      label: type.label,
      hint: type.hint,
      count: list2.filter((row) => row?.type === type.id).length
    })).filter((type) => type.count > 0)
  ];
}

// src/features/admin/bannerAds/pagePickerIndex.js
var text7 = (value) => value == null ? "" : String(value).trim();
var fold = (value) => text7(value).toLocaleLowerCase("uk");
function nameParts(name) {
  return text7(name).split(/\s+—\s+/).map(text7).filter(Boolean);
}
function sectionOfPath(path) {
  const raw = text7(path);
  const query = raw.split("?")[1] || "";
  if (!query) return "";
  try {
    return text7(new URLSearchParams(query).get("category"));
  } catch {
    return "";
  }
}
var basePath = (path) => text7(path).split("?")[0].replace(/\/+$/, "") || "/";
var sameLabel = (a, b) => fold(a).replace(/\s+/g, " ") === fold(b).replace(/\s+/g, " ");
function baseOption(page, order) {
  const name = text7(page?.name) || text7(page?.path) || "\u2014";
  const parts = nameParts(name);
  return {
    // The record itself — what the form saves from (pageFieldsOf).
    raw: page,
    // The registry's handle. A record without one is keyed by its address, so
    // the picker still cannot print the same page twice.
    id: text7(page?.key) || text7(page?.path),
    name,
    // What the row prints: the last part of the title.
    own: parts.length ? parts[parts.length - 1] : name,
    // The parts of the title before it — used as the trail only when the site
    // itself cannot tell us the branch (see resolveBranches).
    lead: parts.slice(0, -1),
    section: sectionOfPath(page?.path),
    type: text7(page?.type),
    typeLabel: pageTypeLabel(page?.type),
    typeHint: pageTypeHint(page?.type),
    path: text7(page?.path),
    adEnabled: Boolean(page?.adEnabled),
    availability: text7(page?.availability) || (page?.adEnabled ? "open" : "closed"),
    note: text7(page?.note),
    order,
    // Filled in by resolveBranches(): the labels above the row, and the id of
    // the page that opens the nearest of them.
    branch: [],
    parentId: "",
    crumb: "",
    searchText: ""
  };
}
function resolveBranches(options) {
  const categoryBySection = /* @__PURE__ */ new Map();
  options.forEach((option) => {
    if (option.type !== "category" || !option.section) return;
    if (!categoryBySection.has(option.section)) categoryBySection.set(option.section, option);
  });
  const catalogPage = options.find(
    (option) => option.type === "catalog" && basePath(option.path) === "/catalog"
  );
  options.forEach((option) => {
    if (option.type === "subcategory") {
      const parent = categoryBySection.get(option.section);
      if (parent && parent !== option) {
        option.parentId = parent.id;
        option.branch = [...parent.branch, parent.own].filter(Boolean);
      } else {
        option.branch = option.lead;
      }
      return;
    }
    option.branch = option.lead;
    if (option.type === "category" && catalogPage && option.lead.length) {
      if (sameLabel(option.lead[0], catalogPage.own) || sameLabel(catalogPage.name, option.lead[0])) {
        option.parentId = catalogPage.id;
      }
    }
  });
}
function indexSearchText(option) {
  option.crumb = option.branch.join(" \xB7 ");
  option.searchText = fold(
    [option.name, option.own, ...option.branch, option.path, option.typeLabel, option.note, option.section].filter(Boolean).join(" ")
  );
}
function buildPagePickerIndex(pages = []) {
  const rows = Array.isArray(pages) ? pages : [];
  const options = rows.map((page, order) => baseOption(page, order));
  resolveBranches(options);
  options.forEach(indexSearchText);
  return {
    options,
    byId: new Map(options.map((option) => [option.id, option])),
    types: typeFilterOptions(options, { all: "\u0423\u0441\u0456 \u0442\u0438\u043F\u0438" }),
    total: options.length,
    forAds: options.filter((option) => option.adEnabled).length
  };
}
function matchScore(option, tokens) {
  const own = fold(option.own);
  const first = tokens[0] || "";
  let score = 0;
  if (tokens.every((token2) => option.searchText.includes(token2))) {
    score = 2;
    if (own === first) score = 6;
    else if (own.startsWith(first)) score = 5;
    else if (fold(option.crumb).includes(first)) score = 4;
    else if (fold(option.name).includes(first)) score = 3;
  }
  return score;
}
function filterPickerOptions(options = [], { query = "", type = "all", adOnly = false } = {}) {
  const list2 = Array.isArray(options) ? options : [];
  const wanted = text7(type) || "all";
  const tokens = fold(query).split(/\s+/).filter(Boolean);
  const kept = list2.filter((option) => {
    if (wanted !== "all" && option.type !== wanted) return false;
    if (adOnly && !option.adEnabled) return false;
    if (!tokens.length) return true;
    return tokens.every((token2) => option.searchText.includes(token2));
  });
  if (!tokens.length) return kept;
  return kept.map((option) => ({ option, score: matchScore(option, tokens) })).sort((a, b) => b.score - a.score || a.option.order - b.option.order).map((entry) => entry.option);
}
function optionOfPage(input, page) {
  const options = Array.isArray(input) ? input : input?.options || [];
  if (page == null || page === "") return null;
  if (typeof page === "string") {
    const wanted = text7(page);
    return options.find((option) => option.id === wanted || option.path === wanted) || null;
  }
  const id = text7(page.key) || text7(page.id) || text7(page.pageId);
  const path = text7(page.path) || text7(page.pagePath);
  return options.find(
    (option) => id && option.id === id || path && option.path === path
  ) || null;
}
function pickerSummary(index, rows = null) {
  const options = index?.options || [];
  const shown = Array.isArray(rows) ? rows.length : options.length;
  return {
    total: options.length,
    forAds: options.filter((option) => option.adEnabled).length,
    shown,
    closed: Array.isArray(rows) ? rows.filter((option) => !option.adEnabled).length : options.filter((option) => !option.adEnabled).length
  };
}

// src/features/admin/bannerAds/BannerPagePicker.jsx
import { Fragment, jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
var VISIBLE_ROWS = 60;
function BannerPagePicker({
  pages = [],
  page = null,
  onSelect,
  error = "",
  disabled = false
}) {
  const index = useMemo(() => buildPagePickerIndex(pages), [pages]);
  const chosen = useMemo(() => optionOfPage(index, page), [index, page]);
  const [query, setQuery] = useState2("");
  const [type, setType] = useState2("all");
  const [limit, setLimit] = useState2(VISIBLE_ROWS);
  const [open, setOpen] = useState2(!page);
  const [active, setActive] = useState2(-1);
  const listId = useId();
  const searchId = useId();
  const typeId = useId();
  const listRef = useRef(null);
  const rows = useMemo(
    () => filterPickerOptions(index.options, { query, type }),
    [index, query, type]
  );
  const shown = rows.slice(0, Math.max(VISIBLE_ROWS, limit));
  const hidden = rows.length - shown.length;
  const filtering = Boolean(query.trim()) || type !== "all";
  const counts = pickerSummary(index, rows);
  const collapsed = Boolean(chosen) && !open;
  const lastChosen = useRef(chosen?.id || "");
  useEffect(() => {
    const id = chosen?.id || "";
    if (id && id !== lastChosen.current) setOpen(false);
    lastChosen.current = id;
  }, [chosen]);
  const choose = useCallback(
    (option) => {
      if (!option || !option.adEnabled) return;
      onSelect?.(option.raw);
      setOpen(false);
      setActive(-1);
    },
    [onSelect]
  );
  const step = useCallback(
    (delta) => {
      if (!shown.length) return;
      setActive((current) => {
        const from = current < 0 ? delta > 0 ? -1 : shown.length : current;
        const next = Math.min(shown.length - 1, Math.max(0, from + delta));
        const node = listRef.current?.querySelector(`[data-row="${next}"]`);
        if (node && typeof node.scrollIntoView === "function") {
          node.scrollIntoView({ block: "nearest" });
        }
        return next;
      });
    },
    [shown]
  );
  const onKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      step(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      step(-1);
      return;
    }
    if (event.key === "Enter") {
      if (active < 0) return;
      event.preventDefault();
      choose(shown[active]);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      if (chosen) setOpen(false);
      else {
        setQuery("");
        setActive(-1);
      }
    }
  };
  return /* @__PURE__ */ jsxs3("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs3("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs3("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx3("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 01 \xB7 \u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F" }),
        /* @__PURE__ */ jsx3("h3", { className: HEAD_TITLE, children: "\u0414\u0435 \u0441\u0442\u043E\u0457\u0442\u044C \u0431\u0430\u043D\u0435\u0440" }),
        /* @__PURE__ */ jsx3("p", { className: HEAD_HINT, children: "\u0423\u0441\u0456 \u043F\u0443\u0431\u043B\u0456\u0447\u043D\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443 \u2014 \u0437 \u043C\u0430\u0440\u0448\u0440\u0443\u0442\u0456\u0432 \u0456 \u043A\u0430\u0442\u0435\u0433\u043E\u0440\u0456\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0443. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u043E\u0434\u043D\u0443: \u0434\u0430\u043B\u0456 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u0435 \u043B\u0438\u0448\u0435 \u0457\u0457 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043C\u0456\u0441\u0446\u044F." })
      ] }),
      /* @__PURE__ */ jsxs3("p", { className: "shrink-0 text-[10px] tabular-nums text-pewter", children: [
        /* @__PURE__ */ jsx3("span", { className: "font-extrabold text-white", children: index.total }),
        " ",
        pagesCountLabel(index.total)
      ] })
    ] }),
    /* @__PURE__ */ jsxs3("div", { className: PANEL_BODY, children: [
      error ? /* @__PURE__ */ jsx3("p", { className: ERROR_TEXT, children: error }) : null,
      collapsed ? /* @__PURE__ */ jsxs3("div", { children: [
        /* @__PURE__ */ jsxs3(
          "button",
          {
            type: "button",
            onClick: () => setOpen(true),
            disabled,
            "aria-expanded": "false",
            className: "w-full rounded-lg border border-gold/35 bg-gold/[0.07] px-2.5 py-1.5 text-left transition-colors hover:border-gold/60 disabled:opacity-60",
            children: [
              chosen.branch.length ? /* @__PURE__ */ jsx3("span", { className: "block text-[10px] font-bold uppercase tracking-[0.12em] text-champagne", children: chosen.crumb }) : null,
              /* @__PURE__ */ jsxs3("span", { className: "flex flex-wrap items-baseline gap-x-2 gap-y-0.5", children: [
                /* @__PURE__ */ jsx3("span", { className: "min-w-0 truncate text-xs font-extrabold text-white", children: chosen.own }),
                /* @__PURE__ */ jsx3("span", { className: chosen.adEnabled ? CHIP_GOLD : CHIP_OFF, children: chosen.typeLabel }),
                /* @__PURE__ */ jsx3("span", { className: "ml-auto shrink-0 text-[10px] font-extrabold uppercase tracking-[0.1em] text-champagne", children: "\u0417\u043C\u0456\u043D\u0438\u0442\u0438" })
              ] }),
              /* @__PURE__ */ jsx3("span", { className: "mt-0.5 block truncate font-mono text-[9.5px] text-pewter", children: chosen.path })
            ]
          }
        ),
        chosen.note ? /* @__PURE__ */ jsx3("p", { className: NOTE_TEXT, children: chosen.note }) : null,
        !chosen.adEnabled ? /* @__PURE__ */ jsx3("p", { className: NOTE_TEXT, children: "\u0420\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0431\u0430\u043D\u0435\u0440 \u0442\u0443\u0442 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0443 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443." }) : null
      ] }) : null,
      !collapsed ? /* @__PURE__ */ jsxs3(Fragment, { children: [
        /* @__PURE__ */ jsxs3("div", { className: "grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_9.5rem]", children: [
          /* @__PURE__ */ jsxs3("div", { children: [
            /* @__PURE__ */ jsx3("label", { htmlFor: searchId, className: LABEL, children: "\u041F\u043E\u0448\u0443\u043A \u0437\u0430 \u043D\u0430\u0437\u0432\u043E\u044E" }),
            /* @__PURE__ */ jsxs3("div", { className: "relative", children: [
              /* @__PURE__ */ jsx3(
                AdminIcon,
                {
                  paths: ICONS.search,
                  className: "pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-pewter"
                }
              ),
              /* @__PURE__ */ jsx3(
                "input",
                {
                  id: searchId,
                  type: "search",
                  role: "combobox",
                  "aria-expanded": "true",
                  "aria-controls": listId,
                  "aria-autocomplete": "list",
                  "aria-activedescendant": active >= 0 ? `${listId}-${active}` : void 0,
                  value: query,
                  onChange: (event) => {
                    setQuery(event.target.value);
                    setLimit(VISIBLE_ROWS);
                    setActive(-1);
                  },
                  onKeyDown,
                  disabled,
                  placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \u0431\u043E\u043A\u0441\u0438, \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F, \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u0456",
                  className: `${FIELD} pl-7`
                }
              )
            ] })
          ] }),
          /* @__PURE__ */ jsxs3("div", { children: [
            /* @__PURE__ */ jsx3("label", { htmlFor: typeId, className: LABEL, children: "\u0422\u0438\u043F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438" }),
            /* @__PURE__ */ jsx3(
              "select",
              {
                id: typeId,
                value: type,
                onChange: (event) => {
                  setType(event.target.value);
                  setLimit(VISIBLE_ROWS);
                  setActive(-1);
                },
                disabled,
                className: FIELD,
                children: index.types.map((option) => /* @__PURE__ */ jsxs3("option", { value: option.id, children: [
                  option.label,
                  " \xB7 ",
                  option.count
                ] }, option.id))
              }
            )
          ] })
        ] }),
        !chosen ? /* @__PURE__ */ jsx3("p", { className: `${HINT} mt-2`, children: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u0449\u0435 \u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043C\u0456\u0441\u0446\u044F \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u043F\u0456\u0441\u043B\u044F \u0432\u0438\u0431\u043E\u0440\u0443." }) : null,
        /* @__PURE__ */ jsx3("div", { className: "mt-2 overflow-hidden rounded-lg border border-line-dark bg-graphite/30", children: /* @__PURE__ */ jsxs3(
          "div",
          {
            ref: listRef,
            id: listId,
            role: "listbox",
            "aria-label": "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443",
            tabIndex: 0,
            onKeyDown,
            className: "table-scroll max-h-56 overflow-y-auto",
            children: [
              /* @__PURE__ */ jsx3("ul", { className: "divide-y divide-line-dark/40", children: shown.map((option, i) => {
                const isChosen = Boolean(chosen) && option.id === chosen.id;
                const closed = !option.adEnabled;
                const isActive = i === active;
                return /* @__PURE__ */ jsxs3(
                  "li",
                  {
                    "data-row": i,
                    id: `${listId}-${i}`,
                    role: "option",
                    "aria-selected": isChosen,
                    "aria-disabled": closed || void 0,
                    onMouseEnter: () => setActive(i),
                    onClick: () => choose(option),
                    title: closed ? "\u0421\u043B\u0443\u0436\u0431\u043E\u0432\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u2014 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \u0442\u0443\u0442 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" : option.path,
                    className: [
                      closed ? ROW_CLOSED : isChosen ? ROW_ON : `${ROW_OFF} cursor-pointer`,
                      isActive && !isChosen && !closed ? "bg-graphite/70" : ""
                    ].filter(Boolean).join(" "),
                    children: [
                      isChosen ? /* @__PURE__ */ jsx3(
                        "span",
                        {
                          "aria-hidden": "true",
                          className: "absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-gold to-primary"
                        }
                      ) : null,
                      /* @__PURE__ */ jsxs3("span", { className: "flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5", children: [
                        option.branch.length ? /* @__PURE__ */ jsxs3("span", { className: "min-w-0 text-[10px] font-bold uppercase tracking-[0.08em] text-pewter", children: [
                          option.crumb,
                          " \xB7"
                        ] }) : null,
                        /* @__PURE__ */ jsx3(
                          "span",
                          {
                            className: `min-w-0 flex-1 truncate text-[11.5px] font-semibold ${isChosen ? "text-champagne" : "text-white"}`,
                            children: option.own
                          }
                        ),
                        /* @__PURE__ */ jsx3("span", { className: closed ? CHIP_OFF : CHIP_QUIET, children: option.typeLabel })
                      ] }),
                      /* @__PURE__ */ jsxs3("span", { className: "mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0", children: [
                        /* @__PURE__ */ jsx3("span", { className: "truncate font-mono text-[9.5px] text-pewter/80", children: option.path }),
                        closed ? /* @__PURE__ */ jsx3("span", { className: "text-[9.5px] font-bold uppercase tracking-[0.08em] text-pewter/70", children: "\u0440\u0435\u043A\u043B\u0430\u043C\u0438 \u043D\u0435\u043C\u0430\u0454" }) : null
                      ] })
                    ]
                  },
                  option.id
                );
              }) }),
              !shown.length ? /* @__PURE__ */ jsx3("p", { className: "px-3 py-4 text-center text-[11px] text-pewter", children: "\u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0456\u043D\u0448\u0435 \u0441\u043B\u043E\u0432\u043E \u0430\u0431\u043E \u0437\u043D\u0456\u043C\u0456\u0442\u044C \u0444\u0456\u043B\u044C\u0442\u0440." }) : null
            ]
          }
        ) }),
        /* @__PURE__ */ jsxs3("div", { className: "mt-1 flex flex-wrap items-center justify-between gap-1.5", children: [
          /* @__PURE__ */ jsxs3("p", { className: HINT, children: [
            filtering ? `\u0417\u043D\u0430\u0439\u0434\u0435\u043D\u043E ${counts.shown} ${pagesCountLabel(counts.shown)}` : `\u0421\u0442\u043E\u0440\u0456\u043D\u043E\u043A \u0443 \u0441\u043F\u0438\u0441\u043A\u0443: ${counts.total}`,
            hidden > 0 ? ` \xB7 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u043E ${shown.length}` : "",
            counts.closed > 0 ? ` \xB7 ${counts.closed} \u0431\u0435\u0437 \u0440\u0435\u043A\u043B\u0430\u043C\u0438` : ""
          ] }),
          /* @__PURE__ */ jsxs3("div", { className: "flex flex-wrap items-center gap-1.5", children: [
            hidden > 0 ? /* @__PURE__ */ jsxs3(
              "button",
              {
                type: "button",
                onClick: () => setLimit((value) => Math.max(VISIBLE_ROWS, value) + VISIBLE_ROWS),
                disabled,
                className: BTN_GHOST,
                children: [
                  "\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0449\u0435 ",
                  Math.min(VISIBLE_ROWS, hidden)
                ]
              }
            ) : null,
            chosen ? /* @__PURE__ */ jsx3(
              "button",
              {
                type: "button",
                onClick: () => setOpen(false),
                disabled,
                className: BTN_GHOST,
                children: "\u0417\u0433\u043E\u0440\u043D\u0443\u0442\u0438"
              }
            ) : null
          ] })
        ] })
      ] }) : null
    ] })
  ] });
}

// src/features/admin/bannerAds/BannerInfoFields.jsx
import { useId as useId2 } from "react";

// src/lib/bannerFit.js
var text8 = (value) => value == null ? "" : String(value).trim();
var int = (value) => Math.max(0, Math.round(Number(value) || 0));
var px = (value) => `${Math.max(1, Math.round(Number(value) || 0))}px`;
var AD_IMAGE_CLASS = "mx-auto block h-full w-full max-w-full object-contain";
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
function deviceFit(fit, device = "desktop") {
  return fit?.picture?.frames?.[device] || null;
}
function fitRows(fit) {
  return DEVICE_KEYS.map((device) => {
    const row = deviceFit(fit, device);
    return {
      device,
      box: row ? row.box : null,
      frame: row ? row.frame : null,
      picture: row ? row.picture : null,
      bandWidth: row ? row.bandWidth : 0,
      bandHeight: row ? row.bandHeight : 0,
      share: row ? row.share : 0,
      pictureKnown: Boolean(row?.pictureKnown),
      upscaled: Boolean(row?.upscaled)
    };
  });
}

// src/lib/bannerPricing.js
var BANNER_PRICE_COLLECTIONS = {
  services: "promotionPricing",
  tariffs: "promotionTariffs",
  campaigns: "adPromotions"
};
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
var BANNER_TERM_NOTE = {
  noTerms: "\u0423 \xAB\u0426\u0456\u043D\u0430\u0445 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0430\u0445\xBB \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443 \u0434\u043B\u044F \u0431\u0430\u043D\u0435\u0440\u0456\u0432 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u2014 \u0446\u0456\u043D\u0443 \u0432\u0437\u044F\u0442\u0438 \u043D\u0435\u043C\u0430 \u0437\u0432\u0456\u0434\u043A\u0438.",
  noDays: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E: \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F, \u0456 \u0446\u0456\u043D\u0430 \u043F\u043E\u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0430.",
  rounded: "\u041F\u0435\u0440\u0456\u043E\u0434 \u043D\u0435 \u0437\u0431\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u0436\u043E\u0434\u043D\u0438\u043C \u0442\u0430\u0440\u0438\u0444\u043E\u043C \u2014 \u0446\u0456\u043D\u0430 \u0431\u0435\u0440\u0435\u0442\u044C\u0441\u044F \u0437\u0430 \u043D\u0430\u0439\u0431\u043B\u0438\u0436\u0447\u0438\u0439 \u0441\u0442\u0440\u043E\u043A.",
  longer: "\u041F\u0435\u0440\u0456\u043E\u0434 \u0434\u043E\u0432\u0448\u0438\u0439 \u0437\u0430 \u043D\u0430\u0439\u0434\u043E\u0432\u0448\u0438\u0439 \u0442\u0430\u0440\u0438\u0444 \u2014 \u0446\u0456\u043D\u0430 \u0431\u0435\u0440\u0435\u0442\u044C\u0441\u044F \u0437\u0430 \u043D\u0430\u0439\u0434\u043E\u0432\u0448\u0438\u0439 \u0441\u0442\u0440\u043E\u043A.",
  // An edited banner whose period has already run out: the dates are there, they
  // are simply in the past, and the price list has nothing to price.
  expired: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0432\u0436\u0435 \u043C\u0438\u043D\u0443\u0432 \u2014 \u0446\u0456\u043D\u0430 \u043D\u0435 \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F, \u043F\u043E\u043A\u0438 \u0432\u0438 \u043D\u0435 \u0437\u043C\u0456\u043D\u0438\u0442\u0435 \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F."
};
function bannerPricingState(db = {}) {
  const services = Array.isArray(db?.[BANNER_PRICE_COLLECTIONS.services]) ? db[BANNER_PRICE_COLLECTIONS.services] : [];
  const tariffs = Array.isArray(db?.[BANNER_PRICE_COLLECTIONS.tariffs]) ? db[BANNER_PRICE_COLLECTIONS.tariffs] : [];
  return normalizePricingState({ services, tariffs }, { fillDefaults: false });
}
function bannerCampaigns(db = {}) {
  return normalizeAdPromotions(db?.[BANNER_PRICE_COLLECTIONS.campaigns]);
}
var percentOf = (base, discount) => {
  const whole = Math.max(0, Math.round(Number(base) || 0));
  const off = Math.max(0, Math.round(Number(discount) || 0));
  if (whole <= 0 || off <= 0) return 0;
  return Math.round(off / whole * 100);
};
function bannerTerms(db = {}, { now = Date.now() } = {}) {
  const state = bannerPricingState(db);
  const promotions = bannerCampaigns(db);
  const service = state.services.find((row) => row.code === BANNER_PRICE_SERVICE);
  const enabled = service ? service.enabled !== false : true;
  const terms = activeTariffsFor(state, BANNER_PRICE_SERVICE).map((tariff) => {
    const days2 = normalizeDays(tariff.days);
    const quote = resolveAdPrice({
      basePrice: tariff.price,
      serviceKey: BANNER_PRICE_SERVICE,
      planId: tariff.id || tariffId(BANNER_PRICE_SERVICE, days2),
      days: days2,
      promotions,
      now
    });
    return {
      days: days2,
      label: dayLabel(days2),
      planId: tariff.id || tariffId(BANNER_PRICE_SERVICE, days2),
      basePrice: quote.basePrice,
      basePriceLabel: quote.basePriceLabel,
      finalPrice: quote.finalPrice,
      finalPriceLabel: quote.finalPriceLabel,
      discountAmount: quote.discountAmount,
      discountLabel: quote.discountLabel,
      discountPercent: percentOf(quote.basePrice, quote.discountAmount),
      hasDiscount: Boolean(quote.hasDiscount),
      badge: quote.badge || "",
      promotionId: quote.promotionId || "",
      promotionTitle: quote.promotionTitle || "",
      promotionEndsLabel: quote.endsAtLabel || ""
    };
  });
  const days = terms.map((term) => term.days);
  return {
    serviceKey: BANNER_PRICE_SERVICE,
    serviceLabel: BANNER_PRICE_SERVICE_LABEL,
    currency: PRICING_CURRENCY,
    enabled,
    onSale: enabled && terms.length > 0,
    terms,
    days,
    minDays: days.length ? Math.min(...days) : 0,
    maxDays: days.length ? Math.max(...days) : 0,
    note: terms.length ? "" : BANNER_TERM_NOTE.noTerms,
    generatedAt: new Date(now).toISOString()
  };
}
function termDaysForWindow({ startsAt, endsAt } = {}, now = Date.now()) {
  const start = parseMoment(startsAt);
  const end = parseMoment(endsAt, { end: true });
  if (!Number.isFinite(end)) return 0;
  const from = Number.isFinite(start) ? start : now;
  const span = end - from;
  if (!(span > 0)) return 0;
  return Math.max(1, Math.ceil((span - WINDOW_SLACK_MS) / DAY_MS5));
}
function termForDays(days, terms = []) {
  const wanted = normalizeDays(days);
  const list2 = (Array.isArray(terms) ? terms : []).filter((term) => Number(term?.days) > 0).slice().sort((a, b) => a.days - b.days);
  if (!list2.length) {
    return { term: null, exact: false, requestedDays: wanted, note: BANNER_TERM_NOTE.noTerms };
  }
  if (!wanted) {
    return { term: null, exact: false, requestedDays: 0, note: BANNER_TERM_NOTE.noDays };
  }
  const exact = list2.find((term) => term.days === wanted);
  if (exact) return { term: exact, exact: true, requestedDays: wanted, note: "" };
  const covering = list2.find((term) => term.days >= wanted);
  if (covering) {
    return { term: covering, exact: false, requestedDays: wanted, note: BANNER_TERM_NOTE.rounded };
  }
  return {
    term: list2[list2.length - 1],
    exact: false,
    requestedDays: wanted,
    note: BANNER_TERM_NOTE.longer
  };
}
function quoteBannerPrice({ db = {}, termDays = 0, now = Date.now(), terms = null } = {}) {
  const list2 = Array.isArray(terms) ? { currency: PRICING_CURRENCY, enabled: true, terms } : bannerTerms(db, { now });
  const resolved = termForDays(termDays, list2.terms);
  const term = resolved.term;
  return {
    serviceKey: BANNER_PRICE_SERVICE,
    serviceLabel: BANNER_PRICE_SERVICE_LABEL,
    currency: list2.currency || PRICING_CURRENCY,
    serviceEnabled: list2.enabled !== false,
    // The period the owner asked for, and the length that actually pays for it.
    requestedDays: resolved.requestedDays,
    termDays: term?.days || 0,
    termLabel: term ? dayLabel(term.days) : "",
    planId: term?.planId || "",
    matched: Boolean(term),
    exact: Boolean(resolved.exact),
    note: resolved.note || "",
    basePrice: normalizePrice(term?.basePrice),
    basePriceLabel: priceLabel(term?.basePrice),
    discountAmount: normalizePrice(term?.discountAmount),
    discountLabel: priceLabel(term?.discountAmount),
    discountPercent: percentOf(term?.basePrice, term?.discountAmount),
    finalPrice: normalizePrice(term?.finalPrice),
    finalPriceLabel: priceLabel(term?.finalPrice),
    hasDiscount: Boolean(term?.hasDiscount),
    promotionId: term?.promotionId || "",
    promotionTitle: term?.promotionTitle || "",
    badge: term?.badge || "",
    terms: list2.terms
  };
}

// src/features/admin/bannerAds/bannerFormDraft.js
var text9 = (value) => String(value ?? "").trim();
var DAY_MS6 = 24 * 60 * 60 * 1e3;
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
var slotIsDrawn = (slot) => Boolean(slot) && !slot.orphan && DRAWABLE_SLOT_KEYS.has(text9(slot.key));
var slotIsOff = (slot) => text9(slot?.status) === "disabled";
function emptyDraft() {
  return {
    title: "",
    pageId: "",
    pageType: "",
    pagePath: "",
    // The page in words: its own name and the branch above it. Stored with the
    // address so a saved banner can always say where it stands (see pageFieldsOf).
    pageLabel: "",
    parentCategoryLabel: "",
    slotKey: "",
    imageUrl: "",
    imageWidth: "",
    imageHeight: "",
    avgColor: "",
    imageFilename: "",
    href: "",
    price: "",
    // The paid period, in days. Left empty it is DERIVED from the two dates
    // below (see draftTermDays) — the form has no «days» box of its own, because
    // two places to say «7 днів» is one place too many.
    termDays: "",
    startsAt: "",
    endsAt: "",
    note: ""
  };
}
function draftFromBanner(row = {}) {
  const banner = row || {};
  const draft = emptyDraft();
  BANNER_EDITABLE_FIELDS.forEach((field) => {
    if (!Object.prototype.hasOwnProperty.call(banner, field)) return;
    draft[field] = banner[field] == null ? "" : String(banner[field]);
  });
  draft.startsAt = toInputMoment(banner.startsAt);
  draft.endsAt = toInputMoment(banner.endsAt);
  const override = Number(banner.priceOverride) || 0;
  draft.price = override > 0 ? String(override) : "";
  draft.termDays = "";
  draft.imageFilename = fileNameOf(banner.imageUrl);
  return draft;
}
function fileNameOf(url) {
  const raw = text9(url);
  if (!raw) return "";
  const clean3 = raw.split("?")[0].split("#")[0];
  const parts = clean3.split("/");
  return parts[parts.length - 1] || clean3;
}
function draftIsEmpty(draft = {}) {
  return Object.entries(emptyDraft()).every(
    ([key, value]) => String(draft?.[key] ?? "") === String(value)
  );
}
function describePage(page) {
  if (!page) return null;
  const name = text9(page.name);
  const split = name.split(/\s+—\s+/);
  const parent = split.length > 1 ? split[0] : "";
  const own = split.length > 1 ? split.slice(1).join(" \u2014 ") : name;
  return {
    key: text9(page.key),
    name,
    parent,
    own,
    path: text9(page.path),
    type: text9(page.type),
    typeLabel: pageTypeLabel(page.type),
    typeHint: pageTypeHint(page.type),
    adEnabled: Boolean(page.adEnabled),
    note: text9(page.note),
    isCategory: ["category", "subcategory"].includes(text9(page.type))
  };
}
function pageOfDraft(draft = {}, pages = []) {
  const wanted = text9(draft?.pageId);
  if (!wanted) return null;
  return (Array.isArray(pages) ? pages : []).find((page) => text9(page.key) === wanted) || null;
}
function pageFieldsOf(page, pageIndex = null) {
  const described = describePage(page);
  if (!described) {
    return {
      pageId: "",
      pageType: "",
      pagePath: "",
      pageLabel: "",
      parentCategoryLabel: ""
    };
  }
  const option = pageIndex ? optionOfPage(pageIndex, page) : null;
  if (option) {
    return {
      pageId: option.id,
      pageType: option.type,
      pagePath: option.path,
      pageLabel: option.own,
      parentCategoryLabel: option.branch.join(" \xB7 ")
    };
  }
  return {
    pageId: described.key,
    pageType: described.type,
    pagePath: described.path,
    pageLabel: described.own,
    parentCategoryLabel: described.parent
  };
}
function pageSummaryOf(draft = {}, pageIndex = null) {
  const page = pageOfDraft(draft, pageIndex ? pageIndex.options.map((option2) => option2.raw) : []);
  const option = pageIndex ? optionOfPage(pageIndex, page || draft) : null;
  if (option) {
    return {
      known: true,
      name: option.own,
      branch: option.branch.join(" \xB7 "),
      path: option.path,
      typeLabel: option.typeLabel,
      adEnabled: option.adEnabled,
      label: [option.branch.join(" \xB7 "), option.own].filter(Boolean).join(" \xB7 ")
    };
  }
  const storedLabel = text9(draft?.pageLabel);
  const storedParent = text9(draft?.parentCategoryLabel);
  const storedPath = text9(draft?.pagePath);
  if (!storedLabel && !storedParent && !storedPath) return null;
  return {
    known: false,
    name: storedLabel || storedPath,
    branch: storedParent,
    path: storedPath,
    typeLabel: pageTypeLabel(draft?.pageType),
    adEnabled: false,
    label: [storedParent, storedLabel].filter(Boolean).join(" \xB7 ") || storedPath
  };
}
function placesForDraft(slots = [], draft = {}) {
  if (!text9(draft?.pageType)) return [];
  return slotsForPage(slots, {
    pageId: text9(draft.pageId),
    pageType: text9(draft.pageType),
    path: text9(draft.pagePath)
  });
}
function placeGroups(slots = [], draft = {}) {
  const all = placesForDraft(slots, draft);
  return {
    all,
    drawn: all.filter((slot) => slotIsDrawn(slot)),
    undrawn: all.filter((slot) => !slotIsDrawn(slot))
  };
}
function slotOfDraft(slots = [], slotKey = "") {
  const wanted = text9(slotKey);
  if (!wanted) return null;
  return (Array.isArray(slots) ? slots : []).find(
    (slot) => text9(slot?.key) === wanted || text9(slot?.id) === wanted
  ) || null;
}
function occupiedPlaces(slots = [], draft = {}, banners = [], { now = Date.now(), selfId = "" } = {}) {
  const map = {};
  const candidate = {
    pageId: text9(draft?.pageId),
    pageType: text9(draft?.pageType),
    pagePath: text9(draft?.pagePath)
  };
  (Array.isArray(slots) ? slots : []).forEach((slot) => {
    const holder = placeHolder({ ...candidate, slotKey: slot.key }, banners, {
      now,
      selfId: text9(selfId)
    });
    if (holder) map[text9(slot.key)] = holder;
  });
  return map;
}
function sizeOfSlot(slot) {
  if (!slot) return null;
  return slotSizeOf(slot);
}
function sizeGuardOf(slot) {
  if (!slot) {
    return {
      state: "none",
      size: null,
      width: 0,
      height: 0,
      message: "\u0420\u043E\u0437\u043C\u0456\u0440 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F, \u0449\u043E\u0439\u043D\u043E \u0432\u0438 \u043E\u0431\u0435\u0440\u0435\u0442\u0435 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435: \u0432\u0456\u043D \u043D\u0430\u043B\u0435\u0436\u0438\u0442\u044C \u043C\u0456\u0441\u0446\u044E, \u0430 \u043D\u0435 \u0431\u0430\u043D\u0435\u0440\u0443."
    };
  }
  const size = sizeOfSlot(slot);
  const width = Math.round(Number(size?.width) || 0);
  const height = Math.round(Number(size?.height) || 0);
  if (!width || !height) {
    return {
      state: "none",
      size: null,
      width: 0,
      height: 0,
      message: "\u0414\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E \u0440\u043E\u0437\u043C\u0456\u0440 \u0431\u0430\u043D\u0435\u0440\u0430. \u0417\u0430\u0434\u0430\u0439\u0442\u0435 \u0448\u0438\u0440\u0438\u043D\u0443 \u0439 \u0432\u0438\u0441\u043E\u0442\u0443 \u0443 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB \u2014 \u0443 \u043A\u0430\u0440\u0442\u0446\u0456 \u0431\u0430\u043D\u0435\u0440\u0430 \u0440\u043E\u0437\u043C\u0456\u0440 \u043D\u0435 \u0432\u0432\u043E\u0434\u0438\u0442\u044C\u0441\u044F."
    };
  }
  if (!slotSizeIsSet(slot)) {
    return {
      state: "unset",
      size,
      width,
      height,
      message: `\u0412\u043B\u0430\u0441\u043D\u0438\u0439 \u0440\u043E\u0437\u043C\u0456\u0440 \u0446\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u0449\u0435 \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E \u2014 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u043E \u0442\u0438\u043F\u043E\u0432\u0438\u0439 \u0440\u043E\u0437\u043C\u0456\u0440 \u043C\u0430\u043A\u0435\u0442\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438, ${sizeLabel(size)}. \u0417\u0430\u0434\u0430\u0439\u0442\u0435 \u0440\u043E\u0437\u043C\u0456\u0440 \u0443 \xAB\u041C\u0456\u0441\u0446\u044F\u0445 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB, \u0456\u043D\u0430\u043A\u0448\u0435 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0454\u0442\u044C\u0441\u044F.`
    };
  }
  return { state: "ok", size, width, height, message: "" };
}
function boxesOfSlot(slot) {
  if (!slot) return {};
  return placeFit(slot).boxes || {};
}
function sizeRowsOfSlot(slot) {
  const size = sizeOfSlot(slot);
  if (!size) return [];
  const boxes = boxesOfSlot(slot);
  const ceiling = Number(size.maxHeight) || 0;
  return [
    { id: "creative", label: "\u041C\u0430\u043A\u0435\u0442 \u0431\u0430\u043D\u0435\u0440\u0430", value: sizeLabel(size) },
    { id: "desktop", label: DEVICE_LABELS.desktop, value: sizeLabel(boxes.desktop) },
    { id: "tablet", label: DEVICE_LABELS.tablet, value: sizeLabel(boxes.tablet) },
    { id: "mobile", label: DEVICE_LABELS.mobile, value: sizeLabel(boxes.mobile) },
    {
      id: "ceiling",
      label: "\u041E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F \u0432\u0438\u0441\u043E\u0442\u0438",
      value: ceiling ? `${ceiling} px` : "\u0431\u0435\u0437 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u043D\u044F"
    },
    { id: "fit", label: "\u041F\u0440\u0430\u0432\u0438\u043B\u043E \u043F\u043E\u043A\u0430\u0437\u0443", value: fitModeLabel(size.fitMode) }
  ];
}
function devicesOfSlot(slot) {
  return {
    desktop: slot?.deviceDesktop !== false,
    mobile: slot?.deviceMobile !== false
  };
}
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
function quoteOfDraft(draft = {}, terms = [], now = Date.now()) {
  const days = termDaysOfDraft(draft, now);
  return quoteBannerPrice({ termDays: days, now, terms });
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
function scheduleClampSentence(schedule = null) {
  const clamp = schedule && typeof schedule === "object" ? schedule.clamp : null;
  const effective = schedule && typeof schedule === "object" ? schedule.effective : null;
  if (!clamp || !clamp.start && !clamp.end || !effective) return "";
  const parts = [];
  if (clamp.start && effective.startsAt) {
    parts.push(`\u043F\u043E\u043A\u0430\u0437 \u043D\u0435 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0440\u0430\u043D\u0456\u0448\u0435 \u0437\u0430 ${formatMoment(effective.startsAt)}`);
  }
  if (clamp.end && effective.endsAt) {
    parts.push(`\u043F\u043E\u043A\u0430\u0437 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F ${formatMoment(effective.endsAt)}`);
  }
  if (!parts.length) return "";
  return `\u0421\u0442\u0440\u043E\u043A \u043F\u0435\u0440\u0435\u0440\u0430\u0445\u043E\u0432\u0430\u043D\u043E \u0437\u0430 \u043E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u043C \u043F\u0435\u0440\u0456\u043E\u0434\u043E\u043C: ${parts.join(", ")}. \u0417\u043C\u0456\u043D\u0430 \u0434\u0430\u0442 \u043E\u043F\u043B\u0430\u0442\u0443 \u043D\u0435 \u043F\u043E\u0434\u043E\u0432\u0436\u0443\u0454.`;
}
function priceViewOfDraft(draft = {}, terms = [], now = Date.now()) {
  const quote = quoteOfDraft(draft, terms, now);
  const manual = Math.round(Number(draft?.price)) || 0;
  const isManual = manual > 0 && manual !== quote.finalPrice;
  const base = quote.basePrice;
  const discount = isManual ? Math.max(0, base - manual) : quote.discountAmount;
  const final = isManual ? manual : quote.finalPrice;
  const percent = base > 0 && discount > 0 ? Math.round(discount / base * 100) : 0;
  const end = parseMoment(draft?.endsAt, { end: true });
  const expired = Number.isFinite(end) && end <= now;
  return {
    ...quote,
    // The period the owner's dates make — the tariff's own length is `termDays`.
    days: quote.requestedDays,
    expired,
    note: !quote.termDays && expired ? BANNER_TERM_NOTE.expired : quote.note,
    manual,
    isManual,
    source: isManual ? "manual" : "price-list",
    base,
    discount,
    final,
    percent,
    baseLabel: priceLabel(base),
    discountLabel: priceLabel(discount),
    finalLabel: priceLabel(final),
    hasDiscount: discount > 0,
    priced: Boolean(quote.termDays) || isManual
  };
}
function payloadOf(draft = {}) {
  const width = Number(draft?.imageWidth) || 0;
  const height = Number(draft?.imageHeight) || 0;
  const price = draft?.price === "" || draft?.price == null ? 0 : Number(draft.price);
  const priceIsNumber = Number.isFinite(price) && price > 0;
  return {
    title: text9(draft?.title),
    pageId: text9(draft?.pageId),
    pageType: text9(draft?.pageType),
    pagePath: text9(draft?.pagePath),
    // The selection in words travels WITH the address: the table prints the
    // name, the history keeps it, and a page that is renamed later cannot leave
    // a stored banner with only a query string to show.
    pageLabel: text9(draft?.pageLabel),
    parentCategoryLabel: text9(draft?.parentCategoryLabel),
    slotKey: text9(draft?.slotKey),
    imageUrl: text9(draft?.imageUrl),
    imageWidth: width || void 0,
    imageHeight: height || void 0,
    avgColor: text9(draft?.avgColor),
    href: text9(draft?.href),
    price: priceIsNumber ? price : 0,
    // The amount the owner named himself, under the name the money side reads.
    // `0` means «не вказано» — then the price comes from the price list for the
    // period, which the server settles on every save (src/lib/bannerPricing.js).
    priceOverride: priceIsNumber ? price : 0,
    // The paid period. An empty box is not «no period»: the server derives it
    // from the two moments below, exactly as draftTermDays() does on screen.
    termDays: Number(draft?.termDays) > 0 ? Math.round(Number(draft.termDays)) : termDaysOfDraft(draft),
    // ── THE DATES TRAVEL WITH THEIR ZONE ─────────────────────────────────
    //
    // A `<input type="datetime-local">` gives «2026-12-01T10:00» — a wall clock
    // with no zone in it. The owner typed it on THEIR clock (Kyiv), the server
    // runs on another one (UTC in the container), and `new Date(text)` resolves
    // that same text in whatever zone happens to be reading it. Sent raw, the
    // two disagreed by the offset: an advertiser bought «з 10:00» and the strip
    // went live at 12:00 Kyiv, and the field jumped to 12:00 the moment the row
    // came back. So the moment is resolved HERE, once, on the clock it was typed
    // on, and then sent as an instant the server cannot misread. The empty value
    // stays empty («без обмеження строку»).
    startsAt: normalizeMomentInput(draft?.startsAt),
    endsAt: normalizeMomentInput(draft?.endsAt),
    note: text9(draft?.note)
  };
}
function problemsOf(draft = {}, { slots = [], settings = null, publish = false, now = Date.now(), banners = [], selfId = "" } = {}) {
  return validateBannerDraft(payloadOf(draft), {
    slots,
    settings: settings || formSettings(null),
    publish: Boolean(publish),
    now,
    // The banners already on the site: a save must know whether the place it
    // aims at is free on these pages (see placeOccupant / placeTakenMessage).
    siblings: Array.isArray(banners) ? banners : [],
    selfId: text9(selfId)
  });
}
function publishChecklist(draft = {}, { slots = [], settings = null, now = Date.now(), banners = [], selfId = "", terms = [], currency = "\u20B4" } = {}) {
  const price = priceViewOfDraft(draft, terms, now);
  return {
    ...publishGate(payloadOf(draft), {
      slots,
      settings,
      now,
      siblings: banners,
      selfId,
      // The file's own name, so the row reads «banner-catalog.png · 1240 × 155 px»
      // instead of the upload address.
      pictureName: text9(draft?.imageFilename),
      quote: {
        final: price.final,
        finalLabel: price.finalLabel,
        baseLabel: price.baseLabel,
        discountLabel: price.discountLabel,
        hasDiscount: price.hasDiscount,
        source: price.source
      }
    }),
    currency
  };
}
function actionLabels(mode) {
  if (mode === "create") {
    return { save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443", publish: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438", hint: "" };
  }
  if (mode === "published") {
    return {
      save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438",
      publish: "\u041E\u043D\u043E\u0432\u0438\u0442\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
      hint: "\u0411\u0430\u043D\u0435\u0440 \u0443\u0436\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456: \u0437\u043C\u0456\u043D\u0438 \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F."
    };
  }
  if (mode === "paused") {
    return { save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438", publish: "\u0412\u0456\u0434\u043D\u043E\u0432\u0438\u0442\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456", hint: "\u0411\u0430\u043D\u0435\u0440 \u043F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0434\u043D\u043E." };
  }
  if (mode === "expired") {
    return {
      save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438",
      publish: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438 \u0437\u043D\u043E\u0432\u0443",
      hint: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0438\u043D\u0443\u0432. \u0429\u043E\u0431 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0431\u0430\u043D\u0435\u0440, \u0437\u043C\u0456\u043D\u0456\u0442\u044C \u0434\u0430\u0442\u0443 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F."
    };
  }
  if (mode === "unpublished") {
    return { save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438", publish: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438 \u0437\u043D\u043E\u0432\u0443", hint: "\u0411\u0430\u043D\u0435\u0440 \u0437\u043D\u044F\u0442\u043E \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457." };
  }
  if (mode === "ready") {
    return {
      save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0437\u043C\u0456\u043D\u0438",
      publish: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438",
      hint: "\u0423\u0441\u0456 \u0443\u043C\u043E\u0432\u0438 \u0432\u0438\u043A\u043E\u043D\u0430\u043D\u0456 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0431\u0430\u043D\u0435\u0440\u0430 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454. \u041F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043A\u043D\u043E\u043F\u043A\u0438 \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB."
    };
  }
  return { save: "\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443", publish: "\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438", hint: "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0430 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456." };
}
function formModeOf(banner, now = Date.now()) {
  if (!banner) return "create";
  const status = bannerStatus(banner, now);
  if (status === BANNER_STATUS.ACTIVE || status === BANNER_STATUS.SCHEDULED) return "published";
  return status || BANNER_STATUS.DRAFT;
}
function draftIsDirty(draft = {}, banner = null) {
  if (!banner) return !draftIsEmpty(draft);
  const stored = draftFromBanner(banner);
  return Object.keys(emptyDraft()).some(
    (key) => String(draft?.[key] ?? "") !== String(stored?.[key] ?? "")
  );
}

// src/features/admin/bannerAds/BannerInfoFields.jsx
import { jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
var text10 = (value) => String(value ?? "").trim();
function CarriedRow({ label, value, title = "", muted = false }) {
  return /* @__PURE__ */ jsxs4("div", { className: "flex items-baseline justify-between gap-2 border-b border-line-dark/60 py-1 last:border-b-0", children: [
    /* @__PURE__ */ jsx4("dt", { className: "shrink-0 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: label }),
    /* @__PURE__ */ jsx4(
      "dd",
      {
        title: title || void 0,
        className: `min-w-0 truncate text-right text-[11px] font-semibold tabular-nums ${muted ? "text-pewter" : "text-white"}`,
        children: value
      }
    )
  ] });
}
function BannerInfoFields({
  draft = {},
  setField = () => {
  },
  errors = {},
  saving = false,
  pageSummary = null,
  slot = null,
  sizeGuard = null
}) {
  const titleId = useId2();
  const hrefId = useId2();
  const image = text10(draft?.imageFilename) || fileNameOf(draft?.imageUrl);
  const width = Math.round(Number(draft?.imageWidth) || 0);
  const height = Math.round(Number(draft?.imageHeight) || 0);
  const pixels = width > 0 && height > 0 ? `${width} \xD7 ${height} px` : "";
  const placeWidth = Math.round(Number(sizeGuard?.width) || 0);
  const placeHeight = Math.round(Number(sizeGuard?.height) || 0);
  const placeSize = placeWidth > 0 && placeHeight > 0 ? sizeLabel({ width: placeWidth, height: placeHeight }) : "";
  const placeWhere = text10(slot?.positionLabel) || text10(slot?.position);
  return /* @__PURE__ */ jsxs4("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs4("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs4("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx4("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 06 \xB7 \u041E\u0441\u043D\u043E\u0432\u043D\u0430 \u0456\u043D\u0444\u043E\u0440\u043C\u0430\u0446\u0456\u044F" }),
        /* @__PURE__ */ jsx4("h3", { className: HEAD_TITLE, children: "\u041D\u0430\u0437\u0432\u0430 \u0439 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430" }),
        /* @__PURE__ */ jsx4("p", { className: HEAD_HINT, children: "\u041D\u0430\u0437\u0432\u0430 \u2014 \u0434\u043B\u044F \u0432\u0430\u0441 \u0456 \u0434\u043B\u044F \u0456\u0441\u0442\u043E\u0440\u0456\u0457 \u0437\u043C\u0456\u043D; \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u2014 \u043A\u0443\u0434\u0438 \u043F\u0435\u0440\u0435\u0439\u0434\u0435 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447. \u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430, \u043C\u0456\u0441\u0446\u0435, \u0440\u043E\u0437\u043C\u0456\u0440 \u0456 \u0444\u0430\u0439\u043B \u0443\u0436\u0435 \u043E\u0431\u0440\u0430\u043D\u0456 \u0432\u0438\u0449\u0435 \u0439 \u043B\u0438\u0448\u0435 \u0437\u0432\u0435\u0434\u0435\u043D\u0456 \u0432\u043D\u0438\u0437\u0443." })
      ] }),
      /* @__PURE__ */ jsx4("span", { className: CHIP_QUIET, children: "\u041A\u0440\u043E\u043A 06 \u0437 08" })
    ] }),
    /* @__PURE__ */ jsxs4("div", { className: PANEL_BODY, children: [
      /* @__PURE__ */ jsxs4("div", { className: "grid gap-2 sm:grid-cols-2", children: [
        /* @__PURE__ */ jsxs4("div", { children: [
          /* @__PURE__ */ jsx4("label", { htmlFor: titleId, className: LABEL, children: "\u041D\u0430\u0437\u0432\u0430 \u0431\u0430\u043D\u0435\u0440\u0430" }),
          /* @__PURE__ */ jsx4(
            "input",
            {
              id: titleId,
              type: "text",
              value: draft?.title || "",
              onChange: (event) => setField("title", event.target.value),
              disabled: saving,
              placeholder: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: \u0417\u043D\u0438\u0436\u043A\u0430 20% \u043D\u0430 \u0431\u043E\u043A\u0441\u0438 \u2014 \u043B\u0438\u0441\u0442\u043E\u043F\u0430\u0434",
              className: fieldClass(Boolean(errors?.title))
            }
          ),
          errors?.title ? /* @__PURE__ */ jsx4("p", { className: ERROR_TEXT, children: errors.title }) : /* @__PURE__ */ jsx4("p", { className: HINT, children: "\u0411\u0430\u0447\u0438\u0442\u044C \u043B\u0438\u0448\u0435 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440 \u2014 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447 \u0446\u044E \u043D\u0430\u0437\u0432\u0443 \u043D\u0435 \u0447\u0438\u0442\u0430\u0454." })
        ] }),
        /* @__PURE__ */ jsxs4("div", { children: [
          /* @__PURE__ */ jsx4("label", { htmlFor: hrefId, className: LABEL, children: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430" }),
          /* @__PURE__ */ jsx4(
            "input",
            {
              id: hrefId,
              type: "text",
              inputMode: "url",
              value: draft?.href || "",
              onChange: (event) => setField("href", event.target.value),
              disabled: saving,
              placeholder: "https://shop.com.ua/boxes \u0430\u0431\u043E /catalog?category=boxes",
              className: fieldClass(Boolean(errors?.href))
            }
          ),
          errors?.href ? /* @__PURE__ */ jsx4("p", { className: ERROR_TEXT, children: errors.href }) : /* @__PURE__ */ jsx4("p", { className: HINT, children: "\u041A\u0443\u0434\u0438 \u043F\u0435\u0440\u0435\u0439\u0434\u0435 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447, \u043D\u0430\u0442\u0438\u0441\u043D\u0443\u0432\u0448\u0438 \u043D\u0430 \u0431\u0430\u043D\u0435\u0440." })
        ] })
      ] }),
      /* @__PURE__ */ jsxs4("dl", { className: "mt-2 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1", children: [
        /* @__PURE__ */ jsx4(
          CarriedRow,
          {
            label: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430",
            value: pageSummary?.label || "\u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E",
            muted: !pageSummary,
            title: pageSummary?.path || ""
          }
        ),
        /* @__PURE__ */ jsx4(
          CarriedRow,
          {
            label: "\u041C\u0456\u0441\u0446\u0435",
            value: slot ? [slot.name, placeWhere].filter(Boolean).join(" \xB7 ") : "\u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E",
            muted: !slot
          }
        ),
        /* @__PURE__ */ jsx4(
          CarriedRow,
          {
            label: "\u0420\u043E\u0437\u043C\u0456\u0440",
            value: placeSize || "\u2014",
            muted: !placeSize,
            title: sizeGuard?.state === "unset" ? sizeGuard?.message || "" : ""
          }
        ),
        /* @__PURE__ */ jsx4(
          CarriedRow,
          {
            label: "\u0424\u0430\u0439\u043B",
            value: image ? [image, pixels].filter(Boolean).join(" \xB7 ") : "\u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E",
            muted: !image,
            title: image
          }
        )
      ] }),
      /* @__PURE__ */ jsx4("p", { className: NOTE_TEXT, children: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0443, \u043C\u0456\u0441\u0446\u0435, \u0440\u043E\u0437\u043C\u0456\u0440 \u0456 \u0444\u0430\u0439\u043B \u0437\u0430\u0434\u0430\u044E\u0442\u044C \u043A\u0440\u043E\u043A\u0438 01\u201305 \u0432\u0438\u0449\u0435 \u2014 \u0442\u0443\u0442 \u0432\u043E\u043D\u0438 \u0442\u0456\u043B\u044C\u043A\u0438 \u0437\u0432\u0435\u0434\u0435\u043D\u0456 \u0432 \u043E\u0434\u0438\u043D \u0440\u044F\u0434\u043E\u043A, \u0449\u043E\u0431 \u043D\u0435 \u0432\u0432\u043E\u0434\u0438\u0442\u0438 \u0457\u0445 \u0443\u0434\u0440\u0443\u0433\u0435." })
    ] })
  ] });
}

// src/features/admin/bannerAds/BannerPricingBlock.jsx
import { useId as useId3 } from "react";
import { Link } from "react-router-dom";
import { jsx as jsx5, jsxs as jsxs5 } from "react/jsx-runtime";
var text11 = (value) => String(value ?? "").trim();
function MoneyRow({ label, value, hint = "", strong = false }) {
  return /* @__PURE__ */ jsxs5(
    "div",
    {
      className: `flex items-baseline justify-between gap-2 py-1 ${strong ? "mt-0.5 border-t border-gold/30 pt-1.5" : "border-b border-line-dark/60"}`,
      children: [
        /* @__PURE__ */ jsx5("dt", { className: "shrink-0 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: label }),
        /* @__PURE__ */ jsxs5("dd", { className: "min-w-0 text-right", children: [
          /* @__PURE__ */ jsx5(
            "span",
            {
              className: `tabular-nums ${strong ? "text-[15px] font-extrabold text-gold" : "text-[11.5px] font-semibold text-white"}`,
              children: value
            }
          ),
          hint ? /* @__PURE__ */ jsx5("span", { className: "block truncate text-[9.5px] font-semibold leading-snug text-pewter", children: hint }) : null
        ] })
      ]
    }
  );
}
function BannerPricingBlock({
  draft = {},
  pricing = null,
  now = Date.now(),
  setField = () => {
  },
  saving = false,
  error = ""
}) {
  const terms = Array.isArray(pricing?.terms) ? pricing.terms : [];
  const view = priceViewOfDraft(draft, terms, now);
  const priceId = useId3();
  const offSale = pricing ? pricing.enabled === false : false;
  const noTerms = pricing && !terms.length;
  return /* @__PURE__ */ jsxs5("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs5("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs5("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx5("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 07 \xB7 \u0412\u0430\u0440\u0442\u0456\u0441\u0442\u044C \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F" }),
        /* @__PURE__ */ jsx5("h3", { className: HEAD_TITLE, children: "\u0426\u0456\u043D\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0443 \u0440\u0435\u043A\u043B\u0430\u043C\u0438" }),
        /* @__PURE__ */ jsx5("p", { className: HEAD_HINT, children: "\u0411\u0430\u0437\u043E\u0432\u0430 \u0446\u0456\u043D\u0430, \u0437\u043D\u0438\u0436\u043A\u0430 \u0439 \u0441\u0443\u043C\u0430 \u0440\u0430\u0445\u0443\u044E\u0442\u044C\u0441\u044F \u0437\u0430 \u0441\u0442\u0440\u043E\u043A, \u044F\u043A\u0438\u0439 \u0434\u0430\u044E\u0442\u044C \u0434\u0432\u0456 \u0434\u0430\u0442\u0438 \u043F\u043E\u043A\u0430\u0437\u0443, \u2014 \u0437\u0430 \u043F\u0440\u0430\u0439\u0441\u043E\u043C \xAB\u0426\u0456\u043D\u0438 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0438\xBB." })
      ] }),
      /* @__PURE__ */ jsx5(
        Link,
        {
          to: bannerAdsPath("pricing", "prices"),
          className: "shrink-0 text-[10px] font-bold text-pewter underline decoration-gold/40 underline-offset-2 transition-colors hover:text-champagne",
          children: "\u041F\u0440\u0430\u0439\u0441 \u2192"
        }
      )
    ] }),
    /* @__PURE__ */ jsxs5("div", { className: PANEL_BODY, children: [
      /* @__PURE__ */ jsxs5("dl", { className: "rounded-lg border border-line-dark bg-graphite/40 px-2 py-1", children: [
        /* @__PURE__ */ jsx5(
          MoneyRow,
          {
            label: "\u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443",
            value: view.termLabel || (view.days ? `${view.days} \u0434\u043D.` : "\u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E"),
            hint: view.termLabel && !view.exact && view.days ? `\u043F\u0435\u0440\u0456\u043E\u0434 ${view.days} \u0434\u043D. \u2014 \u0440\u0430\u0445\u0443\u0454\u043C\u043E \u0437\u0430 \u043D\u0430\u0439\u0431\u043B\u0438\u0436\u0447\u0438\u0439 \u0442\u0430\u0440\u0438\u0444` : ""
          }
        ),
        /* @__PURE__ */ jsx5(
          MoneyRow,
          {
            label: "\u0411\u0430\u0437\u043E\u0432\u0430 \u0432\u0430\u0440\u0442\u0456\u0441\u0442\u044C",
            value: view.matched || view.isManual ? view.baseLabel : "\u2014",
            hint: text11(pricing?.serviceLabel) || "\u0411\u0430\u043D\u0435\u0440\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456"
          }
        ),
        /* @__PURE__ */ jsx5(
          MoneyRow,
          {
            label: "\u0417\u043D\u0438\u0436\u043A\u0430",
            value: view.hasDiscount ? `\u2212 ${view.discountLabel}` : "\u043D\u0435\u043C\u0430\u0454",
            hint: view.hasDiscount ? [view.percent ? `${view.percent}%` : "", text11(view.promotionTitle)].filter(Boolean).join(" \xB7 ") : ""
          }
        ),
        /* @__PURE__ */ jsx5(
          MoneyRow,
          {
            label: view.isManual ? "\u0420\u0430\u0437\u043E\u043C (\u0456\u043D\u0434\u0438\u0432\u0456\u0434\u0443\u0430\u043B\u044C\u043D\u0430)" : "\u0420\u0430\u0437\u043E\u043C",
            value: view.priced ? view.finalLabel : "\u2014",
            hint: view.isManual ? "\u0446\u0456\u043D\u0443 \u0432\u043A\u0430\u0437\u0430\u0432 \u0430\u0434\u043C\u0456\u043D\u0456\u0441\u0442\u0440\u0430\u0442\u043E\u0440" : view.hasDiscount ? `\u0435\u043A\u043E\u043D\u043E\u043C\u0456\u044F ${view.discountLabel}` : "",
            strong: true
          }
        )
      ] }),
      /* @__PURE__ */ jsxs5("div", { className: "mt-1.5 flex flex-wrap items-center gap-1", children: [
        /* @__PURE__ */ jsx5("span", { className: view.isManual ? CHIP_GOLD : CHIP_QUIET, children: view.isManual ? "\u0406\u043D\u0434\u0438\u0432\u0456\u0434\u0443\u0430\u043B\u044C\u043D\u0430 \u0446\u0456\u043D\u0430" : "\u0417\u0430 \u0442\u0430\u0440\u0438\u0444\u043E\u043C" }),
        view.isManual ? /* @__PURE__ */ jsxs5("span", { className: "text-[9.5px] leading-snug text-pewter", children: [
          "\u0422\u0430\u0440\u0438\u0444 \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F ",
          view.baseLabel
        ] }) : null
      ] }),
      view.note ? /* @__PURE__ */ jsx5("p", { className: NOTE_TEXT, children: view.note }) : null,
      offSale ? /* @__PURE__ */ jsxs5("p", { className: WARN_TEXT, children: [
        "\u041F\u043E\u0441\u043B\u0443\u0433\u0443 \xAB",
        text11(pricing?.serviceLabel) || "\u0411\u0430\u043D\u0435\u0440\u0438 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456",
        "\xBB \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 \xAB\u0426\u0456\u043D\u0430\u0445 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0430\u0445\xBB \u2014 \u0431\u0430\u043D\u0435\u0440 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F, \u0430\u043B\u0435 \u0437\u0430 \u0442\u0430\u0440\u0438\u0444\u043E\u043C \u0446\u0456\u043D\u0430 \u043D\u0435 \u043F\u043E\u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F."
      ] }) : null,
      noTerms && !offSale ? /* @__PURE__ */ jsx5("p", { className: WARN_TEXT, children: "\u0423 \xAB\u0426\u0456\u043D\u0430\u0445 \u0442\u0430 \u0437\u043D\u0438\u0436\u043A\u0430\u0445\xBB \u043D\u0435\u043C\u0430\u0454 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A\u0443 \u0434\u043B\u044F \u0431\u0430\u043D\u0435\u0440\u0456\u0432 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u2014 \u0446\u0456\u043D\u0443 \u0432\u0437\u044F\u0442\u0438 \u043D\u0435\u043C\u0430 \u0437\u0432\u0456\u0434\u043A\u0438. \u0414\u043E\u0434\u0430\u0439\u0442\u0435 \u0442\u0430\u0440\u0438\u0444, \u0456 \u0441\u0443\u043C\u0430 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0430." }) : null,
      /* @__PURE__ */ jsxs5("div", { className: "mt-2", children: [
        /* @__PURE__ */ jsx5("label", { htmlFor: priceId, className: LABEL, children: "\u0406\u043D\u0434\u0438\u0432\u0456\u0434\u0443\u0430\u043B\u044C\u043D\u0430 \u0432\u0430\u0440\u0442\u0456\u0441\u0442\u044C, \u0433\u0440\u043D" }),
        /* @__PURE__ */ jsx5(
          "input",
          {
            id: priceId,
            type: "number",
            min: "0",
            step: "1",
            value: draft?.price || "",
            onChange: (event) => setField("price", event.target.value),
            disabled: saving,
            placeholder: view.priced ? String(view.final) : "0",
            className: fieldClass(Boolean(error))
          }
        ),
        error ? /* @__PURE__ */ jsx5("p", { className: ERROR_TEXT, children: error }) : /* @__PURE__ */ jsx5("p", { className: HINT, children: "\u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u0441\u0443\u043C\u0430 \u0431\u0435\u0440\u0435\u0442\u044C\u0441\u044F \u0437 \u043F\u0440\u0430\u0439\u0441\u0443. \u0417\u0430\u043F\u043E\u0432\u043D\u0456\u0442\u044C, \u044F\u043A\u0449\u043E \u0446\u044C\u043E\u043C\u0443 \u0440\u0435\u043A\u043B\u0430\u043C\u043E\u0434\u0430\u0432\u0446\u044E \u043F\u043E\u0433\u043E\u0434\u0436\u0435\u043D\u043E \u043E\u0441\u043E\u0431\u043B\u0438\u0432\u0443 \u0446\u0456\u043D\u0443." })
      ] })
    ] })
  ] });
}

// src/features/admin/bannerAds/BannerScheduleFields.jsx
import { useId as useId4 } from "react";

// src/lib/cn.js
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

// src/components/ui/StatusChip.jsx
import { jsx as jsx6, jsxs as jsxs6 } from "react/jsx-runtime";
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
  return /* @__PURE__ */ jsxs6(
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
        dot ? /* @__PURE__ */ jsx6("span", { "aria-hidden": "true", className: "h-1.5 w-1.5 shrink-0 rounded-full bg-current" }) : null,
        children
      ]
    }
  );
}

// src/features/admin/bannerAds/BannerScheduleFields.jsx
import { Fragment as Fragment2, jsx as jsx7, jsxs as jsxs7 } from "react/jsx-runtime";
var text12 = (value) => String(value ?? "").trim();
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
  const startsAt = text12(draft?.startsAt);
  const endsAt = text12(draft?.endsAt);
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
  const startId = useId4();
  const endId = useId4();
  const noteId = useId4();
  const start = parseMoment(draft?.startsAt);
  const base = Number.isFinite(start) ? start : now;
  const preview = schedulePreview(draft, now);
  const days = termDaysOfDraft(draft, now);
  const presetOn = presetOf(draft, base);
  const recalc = draftLifecycle(draft, { banner, now });
  const paidEndLabel = Number.isFinite(recalc.effectiveEndMs) ? formatMoment(recalc.effectiveEndMs) : "";
  const paidStartLabel = Number.isFinite(recalc.effectiveStartMs) ? formatMoment(recalc.effectiveStartMs) : "";
  const showRecalc = recalc.datesChanged || recalc.clampedByPaid || recalc.clampedStartByPaid;
  return /* @__PURE__ */ jsxs7("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs7("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs7("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx7("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 08 \xB7 \u0421\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443" }),
        /* @__PURE__ */ jsx7("h3", { className: HEAD_TITLE, children: "\u041A\u043E\u043B\u0438 \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u0457\u0442\u044C \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" }),
        /* @__PURE__ */ jsx7("p", { className: HEAD_HINT, children: "\u0414\u0432\u0456 \u0434\u0430\u0442\u0438 \u2014 \u0446\u0435 \u0432\u0435\u0441\u044C \u0441\u0442\u0440\u043E\u043A, \u0456 \u0437\u0430 \u043D\u0438\u043C \u0436\u0435 \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0446\u0456\u043D\u0430. \u0421\u0430\u0439\u0442 \u0441\u0430\u043C \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0430\u0454 \u043F\u043E\u043A\u0430\u0437 \u0443 \u0445\u0432\u0438\u043B\u0438\u043D\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u0439 \u0437\u043D\u0456\u043C\u0430\u0454 \u0431\u0430\u043D\u0435\u0440, \u043A\u043E\u043B\u0438 \u0441\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0430\u0454." })
      ] }),
      /* @__PURE__ */ jsx7("span", { className: CHIP_QUIET, children: periodLabel(days) })
    ] }),
    /* @__PURE__ */ jsxs7("div", { className: PANEL_BODY, children: [
      /* @__PURE__ */ jsxs7("div", { className: "grid gap-2 sm:grid-cols-2", children: [
        /* @__PURE__ */ jsxs7("div", { children: [
          /* @__PURE__ */ jsx7("label", { htmlFor: startId, className: LABEL, children: "\u041F\u043E\u0447\u0430\u0442\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443" }),
          /* @__PURE__ */ jsxs7("div", { className: "flex items-center gap-1", children: [
            /* @__PURE__ */ jsx7(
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
            /* @__PURE__ */ jsx7(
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
          errors?.startsAt ? /* @__PURE__ */ jsx7("p", { className: ERROR_TEXT, children: errors.startsAt }) : /* @__PURE__ */ jsx7("p", { className: HINT, children: "\u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457." })
        ] }),
        /* @__PURE__ */ jsxs7("div", { children: [
          /* @__PURE__ */ jsx7("label", { htmlFor: endId, className: LABEL, children: "\u0417\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u043F\u043E\u043A\u0430\u0437\u0443" }),
          /* @__PURE__ */ jsx7(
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
          errors?.endsAt ? /* @__PURE__ */ jsx7("p", { className: ERROR_TEXT, children: errors.endsAt }) : /* @__PURE__ */ jsx7("p", { className: HINT, children: "\u041F\u043E\u0440\u043E\u0436\u043D\u044C\u043E \u2014 \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u0457\u0442\u044C, \u0434\u043E\u043A\u0438 \u0432\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0456\u043C\u0435\u0442\u0435." })
        ] })
      ] }),
      /* @__PURE__ */ jsxs7("div", { className: "mt-2 flex flex-wrap items-center gap-1", children: [
        /* @__PURE__ */ jsx7("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: "\u0421\u0442\u0440\u043E\u043A" }),
        DATE_PRESETS.map((preset) => {
          const on = presetOn === preset.id;
          return /* @__PURE__ */ jsx7(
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
        /* @__PURE__ */ jsx7("span", { className: "ml-1 min-w-0 truncate text-[10px] text-pewter", children: text12(draft?.endsAt) ? `\u0434\u043E ${formatMoment(draft.endsAt)}` : "\u0431\u0435\u0437 \u0434\u0430\u0442\u0438 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F" })
      ] }),
      /* @__PURE__ */ jsxs7("div", { className: "mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1.5", children: [
        /* @__PURE__ */ jsx7("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: "\u041F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457" }),
        preview.status ? /* @__PURE__ */ jsxs7(Fragment2, { children: [
          /* @__PURE__ */ jsx7(StatusChip, { tone: preview.tone, size: "xs", children: preview.label }),
          /* @__PURE__ */ jsx7(
            "p",
            {
              className: "min-w-0 flex-1 text-[10.5px] leading-snug text-pewter",
              title: bannerStatusHint(preview.status),
              "data-status": preview.status,
              children: preview.sentence
            }
          ),
          preview.left ? /* @__PURE__ */ jsx7("span", { className: "shrink-0 text-[10px] font-bold tabular-nums text-champagne", children: preview.left }) : null
        ] }) : /* @__PURE__ */ jsx7("p", { className: "min-w-0 flex-1 text-[10.5px] leading-snug text-champagne", children: "\u0414\u0430\u0442\u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0440\u0430\u043D\u0456\u0448\u0435 \u0437\u0430 \u0434\u0430\u0442\u0443 \u043F\u043E\u0447\u0430\u0442\u043A\u0443 \u2014 \u0432\u0438\u043F\u0440\u0430\u0432\u0442\u0435 \u043E\u0434\u043D\u0443 \u0437 \u043D\u0438\u0445, \u0456 \u0441\u0442\u0440\u043E\u043A \u0441\u0442\u0430\u043D\u0435 \u0447\u0438\u043D\u043D\u0438\u043C." })
      ] }),
      errors?.termDays ? /* @__PURE__ */ jsx7("p", { className: ERROR_TEXT, children: errors.termDays }) : null,
      showRecalc ? /* @__PURE__ */ jsxs7(
        "div",
        {
          "data-recalc": recalc.datesChanged ? "dates" : recalc.clampedByPaid || recalc.clampedStartByPaid ? "paid" : "dates",
          className: "mt-2 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1.5",
          children: [
            /* @__PURE__ */ jsx7("p", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: "\u041F\u0456\u0441\u043B\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F" }),
            recalc.datesChanged ? /* @__PURE__ */ jsx7("p", { className: "mt-0.5 text-[10.5px] leading-snug text-pewter", children: `\u0414\u0430\u0442\u0438 \u0437\u043C\u0456\u043D\u0435\u043D\u043E \u2014 \u0441\u0435\u0440\u0432\u0435\u0440 \u043F\u0435\u0440\u0435\u0440\u0430\u0445\u0443\u0454 \u043E\u0431\u0438\u0434\u0432\u0430 \u043C\u043E\u043C\u0435\u043D\u0442\u0438: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F ${recalc.effectiveStart ? recalc.effectiveStartLabel : "\u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457"}, \u0430 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u0442\u044C\u0441\u044F ${recalc.effectiveEnd ? recalc.effectiveEndLabel : "\u0442\u043E\u0434\u0456, \u043A\u043E\u043B\u0438 \u0432\u0438 \u0437\u043D\u0456\u043C\u0435\u0442\u0435 \u0431\u0430\u043D\u0435\u0440"}.` }) : null,
            recalc.clampedStartByPaid && paidStartLabel ? /* @__PURE__ */ jsx7("p", { className: "mt-0.5 text-[10.5px] font-semibold leading-snug text-champagne", children: `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u043F\u0456\u0437\u043D\u0456\u0448\u0435: \u043F\u043E\u043A\u0430\u0437 \u043D\u0435 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0440\u0430\u043D\u0456\u0448\u0435 \u0437\u0430 ${paidStartLabel}. \u0417\u043C\u0456\u043D\u0430 \u0434\u0430\u0442 \u043D\u0435 \u043F\u043E\u0434\u043E\u0432\u0436\u0443\u0454 \u043E\u043F\u043B\u0430\u0442\u0443 \u2014 \u043D\u043E\u0432\u0438\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043D\u043E\u0432\u043E\u0457 \u043E\u043F\u043B\u0430\u0442\u0438.` }) : null,
            recalc.clampedByPaid && paidEndLabel ? /* @__PURE__ */ jsx7("p", { className: "mt-0.5 text-[10.5px] font-semibold leading-snug text-champagne", children: `\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u043A\u043E\u0440\u043E\u0442\u0448\u0438\u0439 \u0437\u0430 \u0446\u0456 \u0434\u0430\u0442\u0438: \u043F\u043E\u043A\u0430\u0437 \u0437\u0443\u043F\u0438\u043D\u0438\u0442\u044C\u0441\u044F ${paidEndLabel}. \u0417\u043C\u0456\u043D\u0430 \u0434\u0430\u0442 \u043D\u0435 \u043F\u043E\u0434\u043E\u0432\u0436\u0443\u0454 \u043E\u043F\u043B\u0430\u0442\u0443 \u2014 \u043D\u043E\u0432\u0438\u0439 \u043F\u0435\u0440\u0456\u043E\u0434 \u043F\u043E\u0447\u0438\u043D\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043D\u043E\u0432\u043E\u0457 \u043E\u043F\u043B\u0430\u0442\u0438.` }) : null,
            recalc.next ? /* @__PURE__ */ jsx7("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter/80", children: recalc.remaining ? `${recalc.next.label} \xB7 \u0437\u0430 ${recalc.remaining}` : recalc.next.label }) : null
          ]
        }
      ) : null,
      /* @__PURE__ */ jsxs7("div", { className: "mt-2", children: [
        /* @__PURE__ */ jsx7("label", { htmlFor: noteId, className: LABEL, children: "\u041D\u043E\u0442\u0430\u0442\u043A\u0430 \u0434\u043B\u044F \u0441\u0435\u0431\u0435" }),
        /* @__PURE__ */ jsx7(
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
      /* @__PURE__ */ jsx7("p", { className: NOTE_TEXT, children: "\u0427\u0430\u0441 \u0431\u0435\u0440\u0435\u0442\u044C\u0441\u044F \u0437 \u0433\u043E\u0434\u0438\u043D\u043D\u0438\u043A\u0430 \u0432\u0430\u0448\u043E\u0433\u043E \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430: \u0441\u0430\u0439\u0442 \u0432\u0456\u0434\u043A\u0440\u0438\u0432\u0430\u0454 \u0439 \u0437\u0430\u043A\u0440\u0438\u0432\u0430\u0454 \u043F\u043E\u043A\u0430\u0437 \u0443 \u0442\u0443 \u0441\u0430\u043C\u0443 \u0445\u0432\u0438\u043B\u0438\u043D\u0443, \u0430 \xAB\u0421\u0442\u0440\u043E\u043A\xBB \u0440\u0430\u0445\u0443\u0454\u0442\u044C\u0441\u044F \u0432\u0456\u0434 \u0434\u0430\u0442\u0438 \u043F\u043E\u0447\u0430\u0442\u043A\u0443. \u0417\u043C\u0456\u043D\u0438 \u0432 \u0446\u044C\u043E\u043C\u0443 \u0431\u043B\u043E\u0446\u0456 \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u044E\u0442\u044C\u0441\u044F \u043A\u043D\u043E\u043F\u043A\u0430\u043C\u0438 \u0432\u043D\u0438\u0437\u0443 \u2014 \xAB\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443\xBB \u0430\u0431\u043E \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB." })
    ] })
  ] });
}

// src/features/admin/bannerAds/BannerSlotPicker.jsx
import { useEffect as useEffect2, useId as useId5, useMemo as useMemo2, useState as useState3 } from "react";
import { jsx as jsx8, jsxs as jsxs8 } from "react/jsx-runtime";
var text13 = (value) => String(value ?? "").trim();
function SizeChips({ slot }) {
  const boxes = boxesOfSlot(slot);
  const devices = devicesOfSlot(slot);
  return /* @__PURE__ */ jsx8("span", { className: "mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0", children: DEVICE_KEYS.map((device) => {
    const on = device === "tablet" ? devices.desktop : devices[device];
    const box = boxes[device];
    return /* @__PURE__ */ jsxs8(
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
  const wanted = text13(query).toLowerCase();
  if (!wanted) return true;
  const haystack = [slot?.name, slot?.positionLabel, slot?.position, slot?.key].map((value) => text13(value).toLowerCase()).join(" ");
  return wanted.split(/\s+/).every((word) => haystack.includes(word));
}
function BannerSlotPicker({
  slots = [],
  draft = {},
  onSelect,
  error = "",
  warning = "",
  occupied = {},
  disabled = false,
  pageSummary = null
}) {
  const searchId = useId5();
  const listId = useId5();
  const { drawn, undrawn } = placeGroups(slots, draft);
  const chosenKey = text13(draft?.slotKey);
  const chosen = drawn.find((slot) => String(slot.key) === chosenKey) || null;
  const hasPage = Boolean(text13(draft?.pageType));
  const pageLine = text13(pageSummary?.label) || text13(draft?.pagePath);
  const [query, setQuery] = useState3("");
  const pageKey2 = `${text13(draft?.pageId)}|${text13(draft?.pageType)}|${text13(draft?.pagePath)}`;
  useEffect2(() => {
    setQuery("");
  }, [pageKey2]);
  const rows = useMemo2(() => drawn.filter((slot) => matchesQuery(slot, query)), [drawn, query]);
  const showSearch = drawn.length >= 3;
  const stale = Boolean(chosenKey) && hasPage && !chosen && drawn.length > 0;
  return /* @__PURE__ */ jsxs8("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs8("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs8("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx8("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 02 \xB7 \u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
        /* @__PURE__ */ jsx8("h3", { className: HEAD_TITLE, children: "\u0422\u043E\u0447\u043A\u0430 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456" }),
        /* @__PURE__ */ jsx8("p", { className: HEAD_HINT, children: "\u041C\u0456\u0441\u0446\u044F, \u044F\u043A\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0441\u043F\u0440\u0430\u0432\u0434\u0456 \u043C\u0430\u043B\u044E\u0454. \u041F\u043E\u043A\u0430\u0437\u0430\u043D\u0456 \u043B\u0438\u0448\u0435 \u0442\u0456, \u0449\u043E \u043D\u0430\u043B\u0435\u0436\u0430\u0442\u044C \u043E\u0431\u0440\u0430\u043D\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456." })
      ] }),
      hasPage ? /* @__PURE__ */ jsxs8("p", { className: "shrink-0 text-[10px] tabular-nums text-pewter", children: [
        /* @__PURE__ */ jsx8("span", { className: "font-extrabold text-white", children: drawn.length }),
        " \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456"
      ] }) : null
    ] }),
    /* @__PURE__ */ jsxs8("div", { className: PANEL_BODY, children: [
      !hasPage ? /* @__PURE__ */ jsxs8("div", { children: [
        /* @__PURE__ */ jsx8("label", { htmlFor: searchId, className: LABEL, children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
        /* @__PURE__ */ jsx8(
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
        /* @__PURE__ */ jsx8("p", { className: HINT, children: "\u041C\u0456\u0441\u0446\u0435 \u043D\u0430\u043B\u0435\u0436\u0438\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456: \u0443 \u043A\u0430\u0442\u0430\u043B\u043E\u0437\u0456 \u2014 \u0441\u043C\u0443\u0433\u0438 \u043D\u0430\u0434 \u0442\u043E\u0432\u0430\u0440\u0430\u043C\u0438, \u0432 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u0456 \u2014 \u043F\u0456\u0434 \u043E\u043F\u0438\u0441\u043E\u043C. \u0429\u043E\u0439\u043D\u043E \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u043E\u0431\u0440\u0430\u043D\u043E, \u0442\u0443\u0442 \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u0457\u0457 \u043F\u043E\u0437\u0438\u0446\u0456\u0457." })
      ] }) : null,
      hasPage && !drawn.length ? /* @__PURE__ */ jsx8("p", { className: NOTE_TEXT, children: "\u041D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0438\u0445 \u043C\u0456\u0441\u0446\u044C. \u041D\u043E\u0432\u0430 \u043F\u043E\u0437\u0438\u0446\u0456\u044F \u0437\u2019\u044F\u0432\u043B\u044F\u0454\u0442\u044C\u0441\u044F \u0442\u0443\u0442 \u0430\u0432\u0442\u043E\u043C\u0430\u0442\u0438\u0447\u043D\u043E, \u043A\u043E\u043B\u0438 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043F\u043E\u0447\u0438\u043D\u0430\u0454 \u043C\u0430\u043B\u044E\u0432\u0430\u0442\u0438 \u0441\u043C\u0443\u0433\u0443." }) : null,
      drawn.length ? /* @__PURE__ */ jsxs8("div", { children: [
        /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2", children: [
          /* @__PURE__ */ jsx8("label", { htmlFor: searchId, className: LABEL, children: "\u0420\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
          pageLine ? /* @__PURE__ */ jsxs8("p", { className: "mb-0.5 min-w-0 truncate text-[10px] text-pewter", title: pageLine, children: [
            "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430: ",
            /* @__PURE__ */ jsx8("span", { className: "font-semibold text-champagne", children: pageLine })
          ] }) : null
        ] }),
        showSearch ? /* @__PURE__ */ jsxs8("div", { className: "relative", children: [
          /* @__PURE__ */ jsx8(
            "span",
            {
              "aria-hidden": "true",
              className: "pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-pewter",
              children: /* @__PURE__ */ jsx8(AdminIcon, { paths: ICONS.search, className: "h-3 w-3" })
            }
          ),
          /* @__PURE__ */ jsx8(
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
        /* @__PURE__ */ jsx8(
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
              const where = text13(slot.positionLabel) || text13(slot.position) || "\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456";
              return /* @__PURE__ */ jsx8("li", { className: "border-b border-line-dark/50 last:border-b-0", children: /* @__PURE__ */ jsxs8(
                "button",
                {
                  type: "button",
                  role: "radio",
                  "aria-checked": active,
                  onClick: () => onSelect?.(slot.key),
                  disabled,
                  className: active ? ROW_ON : ROW_OFF,
                  children: [
                    active ? /* @__PURE__ */ jsx8(
                      "span",
                      {
                        "aria-hidden": "true",
                        className: "absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-gold to-primary"
                      }
                    ) : null,
                    /* @__PURE__ */ jsxs8("span", { className: "flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5", children: [
                      /* @__PURE__ */ jsx8(
                        "span",
                        {
                          className: `min-w-0 flex-1 truncate text-[11.5px] font-semibold ${active ? "text-champagne" : "text-white"}`,
                          children: slot.name
                        }
                      ),
                      off ? /* @__PURE__ */ jsx8("span", { className: CHIP_OFF, children: "\u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435" }) : null,
                      holder ? /* @__PURE__ */ jsx8(
                        "span",
                        {
                          className: CHIP_OFF,
                          title: `\u0417\u0430\u0440\u0430\u0437 \u0443 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0431\u0430\u043D\u0435\u0440 \xAB${text13(
                            holder.title
                          ) || "\u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0438"}\xBB. \u0412 \u043E\u0434\u043D\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043B\u0438\u0448\u0435 \u043E\u0434\u0438\u043D \u0431\u0430\u043D\u0435\u0440.`,
                          children: "\u0437\u0430\u0439\u043D\u044F\u0442\u0435"
                        }
                      ) : null,
                      /* @__PURE__ */ jsx8("span", { className: CHIP_QUIET, children: where })
                    ] }),
                    /* @__PURE__ */ jsxs8("span", { className: "mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-[9.5px] leading-snug text-pewter/80", children: [
                      pageLine ? /* @__PURE__ */ jsx8("span", { className: "min-w-0 max-w-[58%] truncate", title: pageLine, children: pageLine }) : null,
                      pageLine ? /* @__PURE__ */ jsx8("span", { "aria-hidden": "true", className: "text-gold/60", children: "\xB7" }) : null,
                      /* @__PURE__ */ jsx8(SizeChips, { slot })
                    ] }),
                    holder ? /* @__PURE__ */ jsxs8("span", { className: "mt-0.5 block truncate text-[9.5px] leading-snug text-pewter/80", children: [
                      "\u0437\u0430\u0440\u0430\u0437 \u0442\u0443\u0442: ",
                      text13(holder.title) || "\u0431\u0430\u043D\u0435\u0440 \u0431\u0435\u0437 \u043D\u0430\u0437\u0432\u0438"
                    ] }) : null
                  ]
                }
              ) }, slot.key);
            })
          }
        ),
        !rows.length ? /* @__PURE__ */ jsxs8("p", { className: NOTE_TEXT, children: [
          "\u0417\u0430 \u0437\u0430\u043F\u0438\u0442\u043E\u043C \xAB",
          query,
          "\xBB \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u0441\u0435\u0440\u0435\u0434 ",
          drawn.length,
          " \u043C\u0456\u0441\u0446\u044C \u0446\u0456\u0454\u0457 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438."
        ] }) : null,
        showSearch && rows.length && rows.length !== drawn.length ? /* @__PURE__ */ jsxs8("p", { className: HINT, children: [
          "\u041F\u043E\u043A\u0430\u0437\u0430\u043D\u043E ",
          rows.length,
          " \u0456\u0437 ",
          drawn.length,
          " \u2014 ",
          query ? "\u0437\u0432\u0443\u0437\u044C\u0442\u0435 \u0430\u0431\u043E \u043E\u0447\u0438\u0441\u0442\u044C\u0442\u0435 \u043F\u043E\u0448\u0443\u043A" : ""
        ] }) : null
      ] }) : null,
      stale ? /* @__PURE__ */ jsxs8("p", { className: WARN_TEXT, children: [
        "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0435 \u043C\u0456\u0441\u0446\u0435 \xAB",
        text13(draft?.slotKey),
        "\xBB \u0431\u0456\u043B\u044C\u0448\u0435 \u043D\u0435 \u043F\u0440\u043E\u043F\u043E\u043D\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0446\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0456\u043D\u0448\u0435 \u2014 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F, \u0434\u043E\u043A\u0438 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u043D\u0430\u043B\u0435\u0436\u0438\u0442\u044C \u043E\u0431\u0440\u0430\u043D\u0456\u0439 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456."
      ] }) : null,
      error ? /* @__PURE__ */ jsx8("p", { className: ERROR_TEXT, children: error }) : null,
      warning ? /* @__PURE__ */ jsx8("p", { className: WARN_TEXT, children: warning }) : null,
      chosen && slotIsOff(chosen) ? /* @__PURE__ */ jsx8("p", { className: WARN_TEXT, children: "\u0426\u0435 \u043C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0432 \u043F\u0430\u043D\u0435\u043B\u0456: \u0431\u0430\u043D\u0435\u0440 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F, \u0430\u043B\u0435 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043F\u0456\u0441\u043B\u044F \u0442\u043E\u0433\u043E, \u044F\u043A \u0432\u0438 \u0432\u0432\u0456\u043C\u043A\u043D\u0435\u0442\u0435 \u043C\u0456\u0441\u0446\u0435 \u0443 \u0432\u043A\u043B\u0430\u0434\u0446\u0456 \xAB\u041C\u0456\u0441\u0446\u044F \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F\xBB." }) : null,
      chosen && occupied[chosen.key] && !warning ? /* @__PURE__ */ jsx8("p", { className: WARN_TEXT, children: placeTakenMessage(occupied[chosen.key]) }) : null,
      chosen ? /* @__PURE__ */ jsxs8("p", { className: "mt-1.5 flex flex-wrap items-baseline gap-x-1.5 text-[10px] text-pewter", children: [
        /* @__PURE__ */ jsx8("span", { className: CHIP_GOLD, children: "\u043E\u0431\u0440\u0430\u043D\u043E" }),
        /* @__PURE__ */ jsx8("span", { className: "font-semibold text-white", children: chosen.name }),
        /* @__PURE__ */ jsxs8("span", { children: [
          "\xB7 ",
          text13(chosen.positionLabel) || text13(chosen.position) || "\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456"
        ] }),
        pageLine ? /* @__PURE__ */ jsxs8("span", { className: "truncate", children: [
          "\xB7 ",
          pageLine
        ] }) : null
      ] }) : null,
      undrawn.length ? /* @__PURE__ */ jsxs8("p", { className: `${NOTE_TEXT} mt-1.5`, children: [
        /* @__PURE__ */ jsx8("span", { className: "font-bold text-champagne", children: "\u041D\u0435 \u043F\u043E\u043A\u0430\u0437\u0430\u043D\u043E: " }),
        undrawn.map((slot) => slot.name).join(" \xB7 "),
        " \u2014 \u043C\u0456\u0441\u0446\u0435 \u0454 \u0432 \u0440\u0435\u0454\u0441\u0442\u0440\u0456, \u0430\u043B\u0435 \u0436\u043E\u0434\u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u0439\u043E\u0433\u043E \u043F\u043E\u043A\u0438 \u043D\u0435 \u043C\u0430\u043B\u044E\u0454, \u0442\u043E\u0436 \u0431\u0430\u043D\u0435\u0440 \u0442\u0443\u0442 \u043D\u0435 \u0437\u2019\u044F\u0432\u0438\u0432\u0441\u044F \u0431."
      ] }) : null
    ] })
  ] });
}

// src/features/admin/bannerAds/BannerDevicePreview.jsx
import { Link as Link2 } from "react-router-dom";
import { jsx as jsx9, jsxs as jsxs9 } from "react/jsx-runtime";
function screensLine(slot) {
  const place = placeFit(slot);
  return DEVICE_KEYS.map((device) => {
    const box = place.boxes?.[device];
    return `${DEVICE_LABELS[device]} ${box ? sizeLabel(box) : "\u2014"}`;
  }).join(" \xB7 ");
}
function SizeCell({ label, value }) {
  return /* @__PURE__ */ jsxs9("div", { className: "min-w-0", children: [
    /* @__PURE__ */ jsx9("dt", { className: "text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: label }),
    /* @__PURE__ */ jsx9("dd", { className: "truncate text-[13px] font-extrabold tabular-nums text-white", children: value })
  ] });
}
function BannerDevicePreview({ slot = null, error = "", warning = "" }) {
  const guard = sizeGuardOf(slot);
  if (!slot || guard.state === "none") {
    return /* @__PURE__ */ jsxs9("section", { className: PANEL, children: [
      /* @__PURE__ */ jsx9("header", { className: PANEL_HEAD, children: /* @__PURE__ */ jsxs9("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx9("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 03 \xB7 \u0420\u043E\u0437\u043C\u0456\u0440 \u0431\u0430\u043D\u0435\u0440\u0430" }),
        /* @__PURE__ */ jsx9("h3", { className: HEAD_TITLE, children: "\u0420\u043E\u0437\u043C\u0456\u0440 \u0443\u0441\u043F\u0430\u0434\u043A\u043E\u0432\u0443\u0454\u0442\u044C\u0441\u044F \u0432\u0456\u0434 \u043C\u0456\u0441\u0446\u044F" }),
        /* @__PURE__ */ jsx9("p", { className: HEAD_HINT, children: "\u0429\u043E\u0439\u043D\u043E \u0432\u0438 \u043E\u0431\u0435\u0440\u0435\u0442\u0435 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435, \u0442\u0443\u0442 \u0437\u2019\u044F\u0432\u043B\u044F\u0442\u044C\u0441\u044F \u0439\u043E\u0433\u043E \u0448\u0438\u0440\u0438\u043D\u0430 \u0439 \u0432\u0438\u0441\u043E\u0442\u0430 \u0442\u0430 \u0442\u0440\u0438 \u0440\u043E\u0437\u043C\u0456\u0440\u0438 \u0435\u043A\u0440\u0430\u043D\u0456\u0432." })
      ] }) }),
      /* @__PURE__ */ jsxs9("div", { className: PANEL_BODY, children: [
        /* @__PURE__ */ jsx9("p", { className: NOTE_TEXT, children: guard.message }),
        error ? /* @__PURE__ */ jsx9("p", { className: ERROR_TEXT, children: error }) : null
      ] })
    ] });
  }
  const size = guard.size;
  const rows = sizeRowsOfSlot(slot).filter((row) => row.id !== "creative");
  return /* @__PURE__ */ jsxs9("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs9("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs9("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx9("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 03 \xB7 \u0420\u043E\u0437\u043C\u0456\u0440 \u0431\u0430\u043D\u0435\u0440\u0430" }),
        /* @__PURE__ */ jsx9("h3", { className: HEAD_TITLE, children: "\u0420\u043E\u0437\u043C\u0456\u0440 \u0437\u0430\u0434\u0430\u0454 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435" }),
        /* @__PURE__ */ jsx9("p", { className: HEAD_HINT, children: "\u041E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u2014 \u0456 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u043E\u0431\u0440\u0456\u0437\u0430\u043D\u043D\u044F: \u0441\u0430\u0439\u0442 \u0437\u043C\u0435\u043D\u0448\u0443\u0454 \u0439\u043E\u0433\u043E \u043F\u0456\u0434 \u0435\u043A\u0440\u0430\u043D, \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u044E\u0447\u0438 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E." })
      ] }),
      /* @__PURE__ */ jsx9("p", { className: "shrink-0 text-[10px] text-pewter", children: /* @__PURE__ */ jsx9("span", { className: CHIP_QUIET, children: slot.name }) })
    ] }),
    /* @__PURE__ */ jsxs9("div", { className: PANEL_BODY, children: [
      /* @__PURE__ */ jsxs9("div", { className: "rounded-lg border border-gold/25 bg-gold/[0.07] px-2.5 py-1.5", children: [
        /* @__PURE__ */ jsxs9("dl", { className: "flex flex-wrap items-baseline gap-x-4 gap-y-0.5", children: [
          /* @__PURE__ */ jsxs9("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx9("dt", { className: "text-[9px] font-extrabold uppercase tracking-[0.12em] text-gold", children: "\u041C\u0430\u043A\u0435\u0442 \u0431\u0430\u043D\u0435\u0440\u0430" }),
            /* @__PURE__ */ jsx9("dd", { className: "text-[15px] font-extrabold leading-tight tabular-nums text-white", children: sizeLabel(size) })
          ] }),
          /* @__PURE__ */ jsx9(SizeCell, { label: "\u0428\u0438\u0440\u0438\u043D\u0430", value: `${guard.width} px` }),
          /* @__PURE__ */ jsx9(SizeCell, { label: "\u0412\u0438\u0441\u043E\u0442\u0430", value: `${guard.height} px` }),
          /* @__PURE__ */ jsx9(SizeCell, { label: "\u041F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F", value: size.proportion || "\u2014" })
        ] }),
        /* @__PURE__ */ jsxs9("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter", children: [
          "\u0420\u043E\u0437\u043C\u0456\u0440 \u043D\u0435 \u0432\u0432\u043E\u0434\u0438\u0442\u044C\u0441\u044F \u0432 \u043A\u0430\u0440\u0442\u0446\u0456 \u0431\u0430\u043D\u0435\u0440\u0430 \u2014 \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0439\u043E\u0433\u043E \u043C\u043E\u0436\u043D\u0430 \u043B\u0438\u0448\u0435 \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F.",
          " ",
          /* @__PURE__ */ jsx9(
            Link2,
            {
              to: bannerAdsPath("slots"),
              className: "font-bold text-champagne underline decoration-gold/40 underline-offset-2 transition-colors hover:text-white",
              children: "\u0417\u043C\u0456\u043D\u0438\u0442\u0438 \u0440\u043E\u0437\u043C\u0456\u0440 \u043C\u0456\u0441\u0446\u044F"
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsx9("dl", { className: "mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 sm:grid-cols-3", children: rows.map((row) => /* @__PURE__ */ jsxs9(
        "div",
        {
          className: "flex items-baseline justify-between gap-1 border-b border-line-dark/50 py-0.5",
          children: [
            /* @__PURE__ */ jsx9("dt", { className: "text-[9.5px] font-bold uppercase tracking-[0.1em] text-pewter", children: row.label }),
            /* @__PURE__ */ jsx9(
              "dd",
              {
                className: "truncate text-[10.5px] font-semibold tabular-nums text-white",
                title: row.value,
                children: row.value
              }
            )
          ]
        },
        row.id
      )) }),
      /* @__PURE__ */ jsx9("p", { className: "mt-1 text-[10px] text-pewter", children: screensLine(slot) }),
      guard.state === "unset" ? /* @__PURE__ */ jsx9("p", { className: WARN_TEXT, children: guard.message }) : null,
      warning ? /* @__PURE__ */ jsx9("p", { className: WARN_TEXT, children: warning }) : null,
      error ? /* @__PURE__ */ jsx9("p", { className: ERROR_TEXT, children: error }) : null,
      /* @__PURE__ */ jsx9("p", { className: "mt-1 text-[10px] leading-snug text-pewter", children: "\u0426\u0456 \u0442\u0440\u0438 \u043C\u0435\u0436\u0456 \u0439 \u0446\u044E \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u0440\u0430\u0445\u0443\u0454 \u0442\u043E\u0439 \u0441\u0430\u043C\u0438\u0439 \u043C\u043E\u0434\u0443\u043B\u044C, \u0449\u043E \u043C\u0430\u043B\u044E\u0454 \u0441\u043C\u0443\u0433\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0441\u0430\u0439\u0442\u0443, \u0456 \u0442\u043E\u0439 \u0441\u0430\u043C\u0438\u0439, \u0449\u043E \u043F\u043E\u043A\u0430\u0437\u0443\u0454 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u0443 \u043A\u0440\u043E\u0446\u0456 05 \u2014 \u0440\u043E\u0437\u0456\u0439\u0442\u0438\u0441\u044F \u0432\u043E\u043D\u0438 \u043D\u0435 \u043C\u043E\u0436\u0443\u0442\u044C." }),
      /* @__PURE__ */ jsx9("p", { className: "mt-1 text-[10px] leading-snug text-pewter", children: "\u042F\u043A \u0432\u0430\u0448 \u0444\u0430\u0439\u043B \u0432\u0438\u0433\u043B\u044F\u0434\u0430\u0442\u0438\u043C\u0435 \u043D\u0430 \u043A\u043E\u0436\u043D\u043E\u043C\u0443 \u0435\u043A\u0440\u0430\u043D\u0456 \u2014 \u0443 \u043A\u0440\u043E\u0446\u0456 05, \u043E\u0434\u0440\u0430\u0437\u0443 \u043F\u0456\u0434 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0438\u043C \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F\u043C." })
    ] })
  ] });
}

// src/features/admin/bannerSlots/BannerFitPreview.jsx
import { useEffect as useEffect3, useMemo as useMemo3, useState as useState4 } from "react";
import { Fragment as Fragment3, jsx as jsx10, jsxs as jsxs10 } from "react/jsx-runtime";
function frameShareOf(caps, device) {
  const desktop = Number(caps?.desktop) || DEVICE_REFERENCE_WIDTH.desktop;
  const cap = Number(caps?.[device]) || DEVICE_REFERENCE_WIDTH[device];
  const share = cap / Math.max(desktop, cap, DEVICE_REFERENCE_WIDTH.desktop);
  return Math.min(1, Math.max(0.08, share));
}
var TAB2 = "inline-flex items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition";
var TAB_ON2 = "border-gold/60 bg-gold/15 text-gold";
var TAB_OFF2 = "border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne";
function deviceAvailability(devices = {}) {
  const desktop = devices?.desktop !== false;
  const mobile = devices?.mobile !== false;
  return { desktop, tablet: desktop, mobile };
}
var DEVICE_TITLE = {
  desktop: "\u043D\u0430 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0456",
  tablet: "\u043D\u0430 \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0456",
  mobile: "\u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456"
};
var BANNER_CACHE_MS = 20 * 1e3;
function EmptyFrame({ device, available, loading }) {
  if (!available) {
    return /* @__PURE__ */ jsxs10(Fragment3, { children: [
      /* @__PURE__ */ jsx10("span", { className: "text-[10.5px] font-bold text-champagne", children: "\u041D\u0430 \u0446\u044C\u043E\u043C\u0443 \u0435\u043A\u0440\u0430\u043D\u0456 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" }),
      /* @__PURE__ */ jsx10("span", { className: "mt-0.5 text-[10px] leading-snug text-pewter", children: device === "mobile" ? "\u043F\u0435\u0440\u0435\u043C\u0438\u043A\u0430\u0447 Mobile \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F" : "\u043F\u0435\u0440\u0435\u043C\u0438\u043A\u0430\u0447 Desktop \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F" })
    ] });
  }
  if (loading) {
    return /* @__PURE__ */ jsx10("span", { className: "text-[10.5px] font-semibold text-pewter", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0431\u0430\u043D\u0435\u0440\u0438 \u043C\u0456\u0441\u0446\u044F\u2026" });
  }
  return /* @__PURE__ */ jsxs10(Fragment3, { children: [
    /* @__PURE__ */ jsx10("span", { className: "text-[10.5px] font-bold text-pewter", children: "\u0411\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E" }),
    /* @__PURE__ */ jsx10("span", { className: "mt-0.5 text-[10px] leading-snug text-pewter/80", children: "\u043F\u043E\u0440\u043E\u0436\u043D\u044F \u0441\u043C\u0443\u0433\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435 \u0437\u0430\u0439\u043C\u0430\u0454 \u043C\u0456\u0441\u0446\u044F" })
  ] });
}
function BannerFitPreview({
  size,
  imageUrl = "",
  imageTitle = "",
  imageWidth = 0,
  imageHeight = 0,
  imageLive = false,
  imageLoading = false,
  devices = {},
  defaultDevice = "desktop",
  // Is the picture on screen a banner that is ALREADY in the place (the place
  // editor) or a file the owner just chose and has not published yet (the
  // banner form)? Only the first one may be told «показується зараз» or «строк
  // минув» — about a file that was never published both sentences would be a
  // false alarm, so the form switches that line off with `showImageState={false}`.
  showImageState = true,
  className = ""
}) {
  const available = deviceAvailability(devices);
  const [device, setDevice] = useState4(
    DEVICE_KEYS.includes(defaultDevice) ? defaultDevice : "desktop"
  );
  const fit = useMemo3(
    () => bannerFit({
      slot: size,
      image: Number(imageWidth) && Number(imageHeight) ? { width: Number(imageWidth), height: Number(imageHeight) } : null
    }),
    [size, imageWidth, imageHeight]
  );
  const boxes = fit.boxes || {};
  const box = boxes[device];
  const shown = available[device];
  const frameStyle = fit.known ? fit.styles.box : { aspectRatio: "8 / 1" };
  const share = frameShareOf(fit.caps, device);
  const ceiling = Number(size?.maxHeight) || 0;
  const capWidth = Number(fit.caps?.[device]) || 0;
  const naturalWidth = Number(fit.picture?.natural?.width) || 0;
  const pictureMaxWidth = naturalWidth > 0 && capWidth > 0 ? `${Math.round(Math.min(100, naturalWidth / capWidth * 100))}%` : "100%";
  const pictureStyle = {
    maxWidth: pictureMaxWidth,
    backgroundColor: fit.styles.image?.backgroundColor
  };
  return /* @__PURE__ */ jsxs10("section", { className: `rounded-xl border border-line-dark bg-dark/60 px-2.5 py-2 ${className}`, children: [
    /* @__PURE__ */ jsxs10("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1", children: [
      /* @__PURE__ */ jsx10("h4", { className: "text-[10px] font-extrabold uppercase tracking-[0.16em] text-champagne", children: "\u041F\u043E\u043F\u0435\u0440\u0435\u0434\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
      /* @__PURE__ */ jsxs10("p", { className: "text-[10px] text-pewter", children: [
        "\u043C\u0430\u043A\u0435\u0442 ",
        /* @__PURE__ */ jsx10("span", { className: "font-semibold tabular-nums text-white", children: sizeLabel(size) })
      ] })
    ] }),
    /* @__PURE__ */ jsx10("div", { className: "mt-1.5 flex flex-wrap items-center gap-1", role: "group", "aria-label": "\u041F\u0440\u0438\u0441\u0442\u0440\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434\u0443", children: DEVICE_KEYS.map((key) => {
      const on = key === device;
      return /* @__PURE__ */ jsxs10(
        "button",
        {
          type: "button",
          onClick: () => setDevice(key),
          "aria-pressed": on,
          title: available[key] ? `\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438, \u044F\u043A \u0431\u0430\u043D\u0435\u0440 \u0432\u0438\u0433\u043B\u044F\u0434\u0430\u0454 ${DEVICE_TITLE[key]}` : "\u041C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u0435\u043A\u0440\u0430\u043D\u0430",
          className: `${TAB2} ${on ? TAB_ON2 : TAB_OFF2}`,
          children: [
            DEVICE_LABELS[key],
            /* @__PURE__ */ jsx10("span", { className: `tabular-nums ${on ? "text-gold" : "text-pewter/80"}`, children: available[key] && boxes[key] ? `${boxes[key].width}px` : "\u2014" })
          ]
        },
        key
      );
    }) }),
    /* @__PURE__ */ jsxs10("div", { className: "mt-2", style: { maxWidth: `${Math.round(share * 100)}%` }, children: [
      /* @__PURE__ */ jsx10(
        "div",
        {
          className: "relative overflow-hidden rounded-lg border border-line-dark bg-graphite",
          style: shown && imageUrl ? frameStyle : { ...frameStyle, minHeight: 56 },
          children: shown && imageUrl ? (
            // The engine's own picture class: `object-contain`, `max-w-full` and
            // no fixed width — the whole creative is visible, never cropped and
            // never stretched, whatever shape it has. Its inline `max-width` is
            // the file's own pixels, so a small file is not blown up.
            /* @__PURE__ */ jsx10(
              "img",
              {
                src: imageUrl,
                alt: imageTitle || "\u0411\u0430\u043D\u0435\u0440 \u0443 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456",
                width: fit.intrinsic.width || size?.width || 1200,
                height: fit.intrinsic.height || size?.height || 200,
                loading: "lazy",
                decoding: "async",
                style: pictureStyle,
                className: AD_IMAGE_CLASS
              }
            )
          ) : /* @__PURE__ */ jsx10("div", { className: "grid h-full place-items-center px-2 text-center", children: /* @__PURE__ */ jsx10("div", { className: "flex flex-col items-center py-1", children: /* @__PURE__ */ jsx10(EmptyFrame, { device, available: shown, loading: imageLoading }) }) })
        }
      ),
      /* @__PURE__ */ jsxs10("p", { className: "mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[10px] text-pewter", children: [
        /* @__PURE__ */ jsx10("span", { className: "font-semibold tabular-nums text-white", children: shown && box ? sizeLabel(box) : "\u2014" }),
        /* @__PURE__ */ jsx10("span", { children: device === "desktop" ? `\u043A\u043E\u043B\u043E\u043D\u043A\u0430 \u0441\u0430\u0439\u0442\u0443 ${DEVICE_REFERENCE_WIDTH.desktop} px` : device === "tablet" ? `\u0448\u0438\u0440\u0438\u043D\u0430 \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0430 ${DEVICE_REFERENCE_WIDTH.tablet} px` : `\u0448\u0438\u0440\u0438\u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 ${DEVICE_REFERENCE_WIDTH.mobile} px` })
      ] }),
      imageUrl && showImageState ? /* @__PURE__ */ jsx10(
        "p",
        {
          className: `mt-0.5 text-[10px] font-semibold leading-snug ${imageLive ? "text-gold" : "text-warn"}`,
          children: imageLive ? "\u0426\u0435\u0439 \u0431\u0430\u043D\u0435\u0440 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0432 \u043C\u0456\u0441\u0446\u0456 \u0437\u0430\u0440\u0430\u0437." : "\u0411\u0430\u043D\u0435\u0440 \u0443 \u043C\u0456\u0441\u0446\u0456 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u0430\u0431\u043E \u0439\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0434\u043D\u043E."
        }
      ) : null
    ] }),
    /* @__PURE__ */ jsx10("ul", { className: "mt-1.5 grid grid-cols-3 gap-1", children: DEVICE_KEYS.map((key) => /* @__PURE__ */ jsxs10(
      "li",
      {
        className: `rounded-md border px-1.5 py-1 ${key === device ? "border-gold/40 bg-gold/[0.07]" : "border-line-dark bg-graphite/40"}`,
        children: [
          /* @__PURE__ */ jsx10("span", { className: "block text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: DEVICE_LABELS[key] }),
          /* @__PURE__ */ jsx10("span", { className: "mt-0.5 block text-[10.5px] font-semibold tabular-nums text-white", children: available[key] && boxes[key] ? sizeLabel(boxes[key]) : "\u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" })
        ]
      },
      key
    )) }),
    /* @__PURE__ */ jsxs10("p", { className: "mt-1.5 text-[10px] leading-snug text-pewter", children: [
      fitModeLabel(size?.fitMode),
      " \u2014 ",
      fitModeHint(size?.fitMode),
      ceiling > 0 && size?.fitMode !== "fill-width" ? ` \u0412\u0438\u0441\u043E\u0442\u0430 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u0430 ${ceiling} px, \u0442\u043E\u043C\u0443 \u043D\u0430 \u0448\u0438\u0440\u043E\u043A\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u0430\u043D\u0435 \u0432\u0443\u0436\u0447\u0438\u043C \u2014 \u0437\u0430\u0442\u0435 \u0439\u043E\u0433\u043E \u0432\u0438\u0434\u043D\u043E \u0446\u0456\u043B\u043A\u043E\u043C.` : "",
      " ",
      "\u041E\u0434\u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u043C\u0430\u0441\u0448\u0442\u0430\u0431\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0435: \u0434\u0440\u0443\u0433\u0435 \u0444\u043E\u0442\u043E \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0435."
    ] }),
    /* @__PURE__ */ jsx10("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter/80", children: "\u0420\u0430\u043C\u043A\u0443, \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u0439 \u0442\u0440\u0438 \u043C\u0435\u0436\u0456 \u0440\u0430\u0445\u0443\u0454 \u0442\u043E\u0439 \u0441\u0430\u043C\u0438\u0439 \u043C\u043E\u0434\u0443\u043B\u044C, \u0449\u043E \u043C\u0430\u043B\u044E\u0454 \u0441\u043C\u0443\u0433\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0441\u0430\u0439\u0442\u0443 \u2014 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043D\u0435 \u043C\u043E\u0436\u0435 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0456\u043D\u0448\u0435, \u043D\u0456\u0436 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447." })
  ] });
}

// src/features/admin/bannerAds/BannerPreviewPanel.jsx
import { jsx as jsx11, jsxs as jsxs11 } from "react/jsx-runtime";
var shareLabel = (share) => `${Math.max(1, Math.round((Number(share) || 0) * 100))}%`;
function DeviceFitRow({ row, available = true }) {
  const { device, box, picture, bandWidth, share, pictureKnown } = row;
  return /* @__PURE__ */ jsxs11("li", { className: "rounded-md border border-line-dark bg-graphite/40 px-1.5 py-1", children: [
    /* @__PURE__ */ jsx11("span", { className: "block text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: DEVICE_LABELS[device] }),
    /* @__PURE__ */ jsx11("span", { className: "mt-0.5 block text-[10.5px] font-semibold tabular-nums text-white", children: available ? picture ? `${sizeLabel(picture)} \u0443 \u0441\u043C\u0443\u0437\u0456` : "\u2014" : "\u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" }),
    /* @__PURE__ */ jsx11("span", { className: "mt-0.5 block text-[9.5px] leading-snug text-pewter", children: !available ? "\u043C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u0435\u043A\u0440\u0430\u043D\u0430 \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F" : picture && box ? !pictureKnown ? `\u0441\u043C\u0443\u0433\u0430 ${sizeLabel(box)} \xB7 \u0440\u043E\u0437\u043C\u0456\u0440 \u0444\u0430\u0439\u043B\u0443 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E` : bandWidth > 0 ? `\u0441\u043C\u0443\u0433\u0430 ${sizeLabel(box)} \xB7 ${shareLabel(share)} \u0448\u0438\u0440\u0438\u043D\u0438, \u043F\u043E\u043B\u044F \u043F\u043E ${bandWidth} px` : `\u0441\u043C\u0443\u0433\u0430 ${sizeLabel(box)} \xB7 \u0431\u0435\u0437 \u043F\u043E\u043B\u0456\u0432` : "\u0440\u043E\u0437\u043C\u0456\u0440 \u043C\u0456\u0441\u0446\u044F \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E" })
  ] });
}
function BannerPreviewPanel({ slot = null, image = null, title = "" }) {
  const guard = sizeGuardOf(slot);
  const url = String(image?.url || "");
  const width = Math.round(Number(image?.width) || 0);
  const height = Math.round(Number(image?.height) || 0);
  const filename = String(image?.filename || "");
  const known = Boolean(width && height);
  const devices = slot ? devicesOfSlot(slot) : { desktop: true, mobile: true };
  const available = deviceAvailability(devices);
  const fit = slot ? bannerFit({ slot, image: known ? { width, height } : null }) : null;
  const rows = fit ? fitRows(fit) : [];
  if (!slot || guard.state === "none") {
    return /* @__PURE__ */ jsx11("section", { className: PANEL, children: /* @__PURE__ */ jsx11("header", { className: PANEL_HEAD, children: /* @__PURE__ */ jsxs11("div", { className: "min-w-0", children: [
      /* @__PURE__ */ jsx11("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 05 \xB7 \u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
      /* @__PURE__ */ jsx11("h3", { className: HEAD_TITLE, children: "\u041E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u2014 \u0442\u0440\u0438 \u0435\u043A\u0440\u0430\u043D\u0438" }),
      /* @__PURE__ */ jsx11("p", { className: HEAD_HINT, children: "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F, \u0449\u043E\u0439\u043D\u043E \u0431\u0443\u0434\u0435 \u043E\u0431\u0440\u0430\u043D\u0435 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435: \u0440\u0430\u043C\u043A\u0430 \u043C\u0430\u043B\u044E\u0454\u0442\u044C\u0441\u044F \u0437 \u0439\u043E\u0433\u043E \u0440\u043E\u0437\u043C\u0456\u0440\u0456\u0432, \u0430 \u043D\u0435 \u0437 \u0432\u0438\u0433\u0430\u0434\u0430\u043D\u0438\u0445." })
    ] }) }) });
  }
  return /* @__PURE__ */ jsxs11("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs11("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs11("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx11("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 05 \xB7 \u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
        /* @__PURE__ */ jsx11("h3", { className: HEAD_TITLE, children: "\u041E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u2014 \u0442\u0440\u0438 \u0435\u043A\u0440\u0430\u043D\u0438" }),
        /* @__PURE__ */ jsx11("p", { className: HEAD_HINT, children: "\u0422\u043E\u0439 \u0441\u0430\u043C\u0438\u0439 \u0444\u0430\u0439\u043B \u043D\u0430 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0456, \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0456 \u0439 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456. \u041E\u043A\u0440\u0435\u043C\u043E\u0433\u043E \u043C\u043E\u0431\u0456\u043B\u044C\u043D\u043E\u0433\u043E \u043C\u0430\u043A\u0435\u0442\u0430 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u043E \u2014 \u0441\u0430\u0439\u0442 \u0437\u043C\u0435\u043D\u0448\u0443\u0454 \u0446\u0435\u0439." })
      ] }),
      filename ? /* @__PURE__ */ jsx11("p", { className: "min-w-0 max-w-[45%] shrink-0 text-right", children: /* @__PURE__ */ jsx11("span", { className: CHIP_QUIET, title: filename, children: filename }) }) : null
    ] }),
    /* @__PURE__ */ jsxs11("div", { className: PANEL_BODY, children: [
      url ? /* @__PURE__ */ jsxs11("p", { className: "mb-1.5 flex flex-wrap items-baseline gap-x-2 text-[10px] text-pewter", children: [
        /* @__PURE__ */ jsx11("span", { className: "font-bold text-champagne", children: "\u0412\u0430\u0448 \u0444\u0430\u0439\u043B:" }),
        /* @__PURE__ */ jsx11("span", { className: "tabular-nums text-white", children: known ? `${width} \xD7 ${height} px` : "\u0440\u043E\u0437\u043C\u0456\u0440 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E" }),
        known ? /* @__PURE__ */ jsxs11("span", { children: [
          "\u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F ",
          (width / height).toFixed(2),
          " : 1 \xB7 \u043C\u0456\u0441\u0446\u0435",
          " ",
          sizeLabel(guard.size)
        ] }) : null
      ] }) : /* @__PURE__ */ jsx11("p", { className: `${NOTE_TEXT} mt-0`, children: "\u0424\u0430\u0439\u043B \u0449\u0435 \u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E \u2014 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0442\u0435 \u0439\u043E\u0433\u043E \u0432 \u043A\u0440\u043E\u0446\u0456 04, \u0456 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043E\u043D\u043E\u0432\u0438\u0442\u044C\u0441\u044F \u0441\u0430\u043C. \u041F\u043E\u043A\u0438 \u0444\u0430\u0439\u043B\u0443 \u043D\u0435\u043C\u0430\u0454, \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F." }),
      /* @__PURE__ */ jsx11("div", { className: "mt-1.5", children: /* @__PURE__ */ jsx11(
        BannerFitPreview,
        {
          size: guard.size,
          imageUrl: url,
          imageTitle: title || "\u041C\u0430\u043A\u0435\u0442 \u0431\u0430\u043D\u0435\u0440\u0430",
          imageWidth: width,
          imageHeight: height,
          devices,
          showImageState: false
        }
      ) }),
      url && known && rows.length ? /* @__PURE__ */ jsx11("ul", { className: "mt-1.5 grid gap-1 sm:grid-cols-3", children: rows.map((row) => /* @__PURE__ */ jsx11(
        DeviceFitRow,
        {
          row,
          available: Boolean(available[row.device])
        },
        row.device
      )) }) : null,
      guard.state === "unset" ? /* @__PURE__ */ jsx11("p", { className: NOTE_TEXT, children: guard.message }) : null,
      url ? /* @__PURE__ */ jsx11("p", { className: NOTE_TEXT, children: "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043F\u043E\u043A\u0430\u0437\u0443\u0454 \u0444\u0430\u0439\u043B, \u044F\u043A\u0438\u0439 \u0432\u0438 \u043E\u0431\u0440\u0430\u043B\u0438 \u0437\u0430\u0440\u0430\u0437. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432\u0456\u043D \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0432 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u2014 \u0456 \u0437\u043D\u0438\u043A\u043D\u0435 \u0441\u0430\u043C, \u043A\u043E\u043B\u0438 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0438\u043D\u0435." }) : null
    ] })
  ] });
}

// src/features/admin/bannerAds/BannerImageUploadField.jsx
import { useId as useId6, useRef as useRef2, useState as useState5 } from "react";
import { jsx as jsx12, jsxs as jsxs12 } from "react/jsx-runtime";
function weightLabel(bytes) {
  const size = Number(bytes) || 0;
  if (!size) return "";
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} \u041A\u0411`;
  return `${(size / (1024 * 1024)).toFixed(1)} \u041C\u0411`;
}
var ZONE = "rounded-lg border border-dashed p-2 transition-colors duration-150";
var ZONE_EMPTY = `${ZONE} border-gold/45 bg-gold/[0.05] hover:border-gold/70 hover:bg-gold/[0.09]`;
var ZONE_FILLED = `${ZONE} border-gold/30 bg-graphite/40`;
var ZONE_DRAGGING = `${ZONE} border-gold bg-gold/15`;
var ZONE_BAD = `${ZONE} border-danger/60 bg-graphite/40`;
function BannerImageUploadField({
  value = {},
  onChange,
  settings = null,
  slot = null,
  error = "",
  disabled = false
}) {
  const inputId = useId6();
  const inputRef = useRef2(null);
  const [busy, setBusy] = useState5(false);
  const [dragging, setDragging] = useState5(false);
  const [confirming, setConfirming] = useState5(false);
  const [localError, setLocalError] = useState5("");
  const [fileSize, setFileSize] = useState5(0);
  const rules = bannerImageRules(settings);
  const url = String(value?.url || value?.imageUrl || "");
  const width = Number(value?.width || value?.imageWidth) || 0;
  const height = Number(value?.height || value?.imageHeight) || 0;
  const filename = String(value?.filename || value?.imageFilename || "");
  const formatLabel = imageFormatLabel(String(value?.mimeType || "") || mimeOfImageName(filename));
  const placeSize = sizeOfSlot(slot);
  const placeBoxes = slot ? boxesOfSlot(slot) : null;
  const ratioHint = slotRatioHint(placeSize || {});
  const fit = url && placeSize ? imageRatioFit({ imageWidth: width, imageHeight: height }, placeSize) : { level: "none", message: "" };
  const narrowerThanPlace = url && width && placeSize?.width && width < Number(placeSize.width) ? `\u041C\u0430\u043A\u0435\u0442 ${width} px \u0437\u0430\u0432\u0448\u0438\u0440\u0448\u043A\u0438, \u0430 \u0441\u043C\u0443\u0433\u0430 \u0446\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u043D\u0430 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0456 \u2014 ${placeSize.width} px. \u041A\u0430\u0440\u0442\u0438\u043D\u043A\u0443 \u0431\u0443\u0434\u0435 \u0437\u0431\u0456\u043B\u044C\u0448\u0435\u043D\u043E, \u0456 \u0432\u043E\u043D\u0430 \u043C\u043E\u0436\u0435 \u0432\u0438\u0433\u043B\u044F\u0434\u0430\u0442\u0438 \u043C\u2019\u044F\u043A\u0448\u0435 \u0437\u0430 \u043E\u0440\u0438\u0433\u0456\u043D\u0430\u043B.` : "";
  const tooSmall = url ? imageWidthWarning(width, rules) : "";
  const shown = localError || error;
  const locked = disabled || busy;
  const pick = () => {
    if (locked) return;
    inputRef.current?.click();
  };
  const startUpload = async (file) => {
    setLocalError("");
    setConfirming(false);
    const verdict = validateBannerImagePick(file, rules);
    if (!verdict.ok) {
      setLocalError(verdict.error);
      return;
    }
    setBusy(true);
    setFileSize(Number(file.size) || 0);
    try {
      const uploaded = await uploadBannerImage(file);
      onChange?.({
        url: uploaded.url,
        width: uploaded.width || 0,
        height: uploaded.height || 0,
        filename: imageDisplayName(uploaded.originalName || file.name) || uploaded.filename || "",
        mimeType: uploaded.mimeType || "",
        avgColor: ""
      });
    } catch (uploadError) {
      setFileSize(0);
      setLocalError(String(uploadError?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u0430\u0439\u043B."));
    } finally {
      setBusy(false);
    }
  };
  const handleFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) startUpload(file);
  };
  const remove = () => {
    setLocalError("");
    setFileSize(0);
    setConfirming(false);
    onChange?.({ url: "", width: 0, height: 0, filename: "", mimeType: "", avgColor: "" });
  };
  const handleDragOver = (event) => {
    if (locked) return;
    event.preventDefault();
    if (!dragging) setDragging(true);
  };
  const handleDragLeave = (event) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    setDragging(false);
  };
  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    if (locked) return;
    const file = event.dataTransfer?.files?.[0];
    if (file) startUpload(file);
  };
  return /* @__PURE__ */ jsxs12("div", { children: [
    /* @__PURE__ */ jsxs12("div", { className: "flex flex-wrap items-center justify-between gap-1.5", children: [
      /* @__PURE__ */ jsx12("label", { htmlFor: inputId, className: LABEL, children: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430" }),
      ratioHint.ratioLabel ? /* @__PURE__ */ jsxs12("span", { className: CHIP_GOLD, title: ratioHint.text, children: [
        "\u041F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F ",
        ratioHint.ratioLabel
      ] }) : null
    ] }),
    /* @__PURE__ */ jsx12(
      "input",
      {
        id: inputId,
        ref: inputRef,
        type: "file",
        accept: rules.accept,
        onChange: handleFile,
        disabled: locked,
        className: "sr-only"
      }
    ),
    /* @__PURE__ */ jsx12(
      "div",
      {
        onDragOver: handleDragOver,
        onDragEnter: handleDragOver,
        onDragLeave: handleDragLeave,
        onDrop: handleDrop,
        className: dragging ? ZONE_DRAGGING : shown ? ZONE_BAD : url ? ZONE_FILLED : ZONE_EMPTY,
        children: url ? /* @__PURE__ */ jsxs12("div", { className: "flex items-start gap-2", children: [
          /* @__PURE__ */ jsx12("div", { className: "grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-md border border-line-dark bg-dark", children: /* @__PURE__ */ jsx12(
            "img",
            {
              src: url,
              alt: "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0438\u0439 \u043C\u0430\u043A\u0435\u0442 \u0431\u0430\u043D\u0435\u0440\u0430",
              width: width || 240,
              height: height || 80,
              className: "h-full w-full object-contain"
            }
          ) }),
          /* @__PURE__ */ jsxs12("div", { className: "min-w-0 flex-1", children: [
            /* @__PURE__ */ jsx12(
              "p",
              {
                className: "truncate font-mono text-[11px] font-bold text-white",
                title: filename,
                children: filename || "\u0424\u0430\u0439\u043B \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E"
              }
            ),
            /* @__PURE__ */ jsxs12("p", { className: "text-[10px] tabular-nums text-pewter", children: [
              width && height ? `${width} \xD7 ${height} px` : "\u0440\u043E\u0437\u043C\u0456\u0440 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E",
              formatLabel ? ` \xB7 ${formatLabel}` : "",
              fileSize ? ` \xB7 ${weightLabel(fileSize)}` : ""
            ] }),
            confirming ? /* @__PURE__ */ jsxs12("div", { className: "mt-1 flex flex-wrap items-center gap-1.5", children: [
              /* @__PURE__ */ jsx12("span", { className: "text-[10.5px] font-semibold text-champagne", children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438 \u0444\u0430\u0439\u043B \u0456\u0437 \u0431\u0430\u043D\u0435\u0440\u0430?" }),
              /* @__PURE__ */ jsx12(
                "button",
                {
                  type: "button",
                  onClick: remove,
                  disabled: locked,
                  className: "inline-flex items-center gap-1 rounded-lg border border-danger/50 bg-danger/15 px-2 py-1 text-[10.5px] font-bold text-white transition-colors hover:bg-danger/25 disabled:cursor-not-allowed disabled:opacity-50",
                  children: "\u0422\u0430\u043A, \u0432\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
                }
              ),
              /* @__PURE__ */ jsx12(
                "button",
                {
                  type: "button",
                  onClick: () => setConfirming(false),
                  disabled: locked,
                  className: BTN_GHOST,
                  children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
                }
              )
            ] }) : /* @__PURE__ */ jsxs12("div", { className: "mt-1 flex flex-wrap items-center gap-1.5", children: [
              /* @__PURE__ */ jsxs12("button", { type: "button", onClick: pick, disabled: locked, className: BTN_GHOST, children: [
                /* @__PURE__ */ jsx12(AdminIcon, { paths: ICONS.banners, className: "h-3 w-3" }),
                busy ? "\u0425\u0432\u0438\u043B\u0438\u043D\u043A\u0443\u2026" : "\u0417\u0430\u043C\u0456\u043D\u0438\u0442\u0438"
              ] }),
              /* @__PURE__ */ jsx12(
                "button",
                {
                  type: "button",
                  onClick: () => setConfirming(true),
                  disabled: locked,
                  className: BTN_GHOST,
                  children: "\u0412\u0438\u0434\u0430\u043B\u0438\u0442\u0438"
                }
              )
            ] })
          ] })
        ] }) : (
          // Empty state IS the button: Enter and Space work, and the whole frame
          // is a drop target with or without a file in it.
          /* @__PURE__ */ jsxs12(
            "button",
            {
              type: "button",
              onClick: pick,
              disabled: locked,
              className: "flex w-full items-center gap-2 text-left disabled:cursor-not-allowed",
              children: [
                /* @__PURE__ */ jsx12("span", { className: "grid h-14 w-24 shrink-0 place-items-center rounded-md border border-line-dark bg-dark", children: /* @__PURE__ */ jsx12(AdminIcon, { paths: ICONS.banners, className: "h-4 w-4 text-gold/70" }) }),
                /* @__PURE__ */ jsxs12("span", { className: "min-w-0 flex-1", children: [
                  /* @__PURE__ */ jsx12("span", { className: "block text-[11px] font-bold text-white", children: busy ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E \u0444\u0430\u0439\u043B\u2026" : "\u0424\u0430\u0439\u043B \u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E" }),
                  /* @__PURE__ */ jsx12("span", { className: "mt-0.5 block text-[10px] leading-snug text-pewter", children: busy ? "\u0417\u0430\u0447\u0435\u043A\u0430\u0439\u0442\u0435, \u0431\u0443\u0434\u044C \u043B\u0430\u0441\u043A\u0430, \u2014 \u0444\u0430\u0439\u043B \u0456\u0434\u0435 \u043D\u0430 \u0441\u0430\u0439\u0442." : "\u041F\u0435\u0440\u0435\u0442\u044F\u0433\u043D\u0456\u0442\u044C \u0444\u0430\u0439\u043B \u0443 \u0446\u044E \u0440\u0430\u043C\u043A\u0443 \u0430\u0431\u043E \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0437 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430 \u0447\u0438 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430." }),
                  /* @__PURE__ */ jsxs12("span", { className: `${BTN_GHOST} mt-1 pointer-events-none`, children: [
                    /* @__PURE__ */ jsx12(AdminIcon, { paths: ICONS.banners, className: "h-3 w-3" }),
                    "\u041E\u0431\u0440\u0430\u0442\u0438 \u0444\u0430\u0439\u043B"
                  ] })
                ] })
              ]
            }
          )
        )
      }
    ),
    shown ? /* @__PURE__ */ jsx12("p", { className: ERROR_TEXT, children: shown }) : null,
    /* @__PURE__ */ jsxs12("p", { className: HINT, children: [
      "\u041E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u0434\u043B\u044F \u0432\u0441\u0456\u0445 \u043F\u0440\u0438\u0441\u0442\u0440\u043E\u0457\u0432: ",
      rules.formatsLabel,
      " \xB7 \u0434\u043E ",
      rules.maxFileSizeMb,
      " \u041C\u0411.",
      placeSize ? ` \u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u043E\u0432\u0430\u043D\u0438\u0439 \u043C\u0430\u043A\u0435\u0442 \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u043C\u0456\u0441\u0446\u044F \u2014 ${sizeLabel(placeSize)}${placeBoxes ? `, \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456 \u0434\u043E ${placeBoxes.mobile.width} px` : ""}.` : ""
    ] }),
    !placeSize ? /* @__PURE__ */ jsx12("p", { className: NOTE_TEXT, children: "\u0421\u043F\u0435\u0440\u0448\u0443 \u043E\u0431\u0435\u0440\u0456\u0442\u044C \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435 \u2014 \u0439\u043E\u0433\u043E \u0440\u043E\u0437\u043C\u0456\u0440 \u043F\u0456\u0434\u043A\u0430\u0436\u0435 \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u043C\u0430\u043A\u0435\u0442\u0430. \u041A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u0437\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u0439 \u0431\u0435\u0437 \u0446\u044C\u043E\u0433\u043E, \u0430\u043B\u0435 \u0441\u0430\u0439\u0442 \u043D\u0435 \u043F\u043E\u043A\u0430\u0436\u0435 \u0457\u0457, \u0434\u043E\u043A\u0438 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u0435." }) : null,
    fit.level === "warn" ? /* @__PURE__ */ jsx12("p", { className: WARN_TEXT, children: fit.message }) : null,
    fit.level === "ok" ? /* @__PURE__ */ jsx12("p", { className: "mt-1 text-[10px] font-semibold text-gold", children: "\u041F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F \u043C\u0430\u043A\u0435\u0442\u0430 \u0437\u0431\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u0437 \u043C\u0456\u0441\u0446\u0435\u043C \u2014 \u043A\u0430\u0440\u0442\u0438\u043D\u043A\u0430 \u0437\u0430\u043F\u043E\u0432\u043D\u0438\u0442\u044C \u0441\u043C\u0443\u0433\u0443 \u0431\u0435\u0437 \u043F\u043E\u043B\u0456\u0432." }) : null,
    narrowerThanPlace ? /* @__PURE__ */ jsx12("p", { className: WARN_TEXT, children: narrowerThanPlace }) : null,
    tooSmall ? /* @__PURE__ */ jsx12("p", { className: WARN_TEXT, children: tooSmall }) : null
  ] });
}

// src/features/admin/bannerAds/BannerHistoryDialog.jsx
import { useCallback as useCallback2, useEffect as useEffect4, useMemo as useMemo4, useRef as useRef3, useState as useState6 } from "react";
import { jsx as jsx13, jsxs as jsxs13 } from "react/jsx-runtime";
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
function HistoryEntry({ entry }) {
  const changes = historyRows(entry);
  const statusLine = historyStatusLine(entry);
  return /* @__PURE__ */ jsxs13("li", { className: "border-b border-line-dark/70 px-3 py-2 last:border-b-0", children: [
    /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1", children: [
      /* @__PURE__ */ jsxs13("div", { className: "flex min-w-0 flex-wrap items-center gap-1.5", children: [
        /* @__PURE__ */ jsx13(StatusChip, { tone: historyTone(entry), size: "xs", children: historyTitle(entry) }),
        statusLine ? /* @__PURE__ */ jsx13("span", { className: "text-[10.5px] font-semibold text-pewter", children: statusLine }) : null
      ] }),
      /* @__PURE__ */ jsxs13("p", { className: "shrink-0 text-[10px] tabular-nums text-pewter", children: [
        historyMoment(entry),
        /* @__PURE__ */ jsx13("span", { className: "mx-1 text-pewter/50", children: "\xB7" }),
        historyActor(entry)
      ] })
    ] }),
    changes.length ? /* @__PURE__ */ jsx13("dl", { className: "mt-1 grid gap-x-3 gap-y-0.5 sm:grid-cols-2", children: changes.map((change) => /* @__PURE__ */ jsxs13("div", { className: "flex min-w-0 items-baseline gap-1 text-[10.5px]", children: [
      /* @__PURE__ */ jsxs13("dt", { className: "shrink-0 text-pewter", children: [
        change.label,
        ":"
      ] }),
      /* @__PURE__ */ jsxs13("dd", { className: "min-w-0 truncate text-white", children: [
        /* @__PURE__ */ jsx13("span", { className: "text-pewter/80 line-through decoration-pewter/40", children: change.from }),
        /* @__PURE__ */ jsx13("span", { "aria-hidden": "true", className: "mx-1 text-gold", children: "\u2192" }),
        /* @__PURE__ */ jsx13("span", { className: "font-semibold", children: change.to })
      ] })
    ] }, change.field)) }) : /* @__PURE__ */ jsx13("p", { className: "mt-0.5 text-[10.5px] text-pewter", children: "\u0417\u043D\u0430\u0447\u0435\u043D\u043D\u044F \u043D\u0435 \u0437\u043C\u0456\u043D\u0438\u043B\u0438\u0441\u044F \u2014 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0441\u0430\u043C \u0444\u0430\u043A\u0442 \u0434\u0456\u0457." }),
    entry?.note && String(entry.note).trim() !== historyTitle(entry) ? /* @__PURE__ */ jsx13("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter/85", children: entry.note }) : null
  ] });
}
function BannerHistoryList({ entries = [] }) {
  return /* @__PURE__ */ jsx13("ul", { children: entries.map((entry) => /* @__PURE__ */ jsx13(HistoryEntry, { entry }, entry.id)) });
}
function BannerHistoryDialog({ banner, onClose }) {
  const closeRef = useRef3(null);
  const [entries, setEntries] = useState6([]);
  const [loading, setLoading] = useState6(true);
  const [error, setError] = useState6("");
  const [attempt, setAttempt] = useState6(0);
  const [onlyMoves, setOnlyMoves] = useState6(false);
  const bannerId = String(banner?.id || "");
  const state = useMemo4(() => bannerRowState(banner || {}, Date.now()), [banner]);
  const page = useMemo4(() => bannerPageOf(banner || {}), [banner]);
  useEffect4(() => {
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
  const close = useCallback2(() => onClose?.(), [onClose]);
  useEffect4(() => {
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [close]);
  useEffect4(() => {
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);
  const shown = onlyMoves ? entries.filter((entry) => ["publish", "pause", "resume", "unpublish", "expired"].includes(String(entry.action || ""))) : entries;
  return /* @__PURE__ */ jsx13(
    "div",
    {
      className: "fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4",
      onClick: close,
      role: "presentation",
      children: /* @__PURE__ */ jsxs13(
        "div",
        {
          role: "dialog",
          "aria-modal": "true",
          "aria-labelledby": "banner-history-title",
          onClick: (event) => event.stopPropagation(),
          className: `${PANEL} flex max-h-[92vh] w-full flex-col overflow-hidden rounded-b-none sm:max-w-2xl sm:rounded-xl`,
          children: [
            /* @__PURE__ */ jsxs13("header", { className: PANEL_HEAD, children: [
              /* @__PURE__ */ jsxs13("div", { className: "min-w-0", children: [
                /* @__PURE__ */ jsx13("p", { className: EYEBROW, children: "\u0411\u0430\u043D\u0435\u0440\u043D\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \xB7 \u0406\u0441\u0442\u043E\u0440\u0456\u044F" }),
                /* @__PURE__ */ jsx13("h2", { id: "banner-history-title", className: HEAD_TITLE, children: String(banner?.title || "").trim() || "\u0411\u0435\u0437 \u043D\u0430\u0437\u0432\u0438" }),
                /* @__PURE__ */ jsxs13("p", { className: "mt-0.5 text-[10.5px] leading-snug text-pewter", children: [
                  bannerPlaceOf(banner || {}),
                  page.path ? ` \xB7 ${page.name}` : ""
                ] })
              ] }),
              /* @__PURE__ */ jsxs13("div", { className: "flex shrink-0 items-center gap-1.5", children: [
                /* @__PURE__ */ jsx13(StatusChip, { tone: state.tone, size: "xs", dot: true, children: state.label }),
                /* @__PURE__ */ jsxs13(
                  "button",
                  {
                    ref: closeRef,
                    type: "button",
                    onClick: close,
                    "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u0456\u0441\u0442\u043E\u0440\u0456\u044E",
                    className: BTN_GHOST,
                    children: [
                      /* @__PURE__ */ jsx13(AdminIcon, { paths: CLOSE_ICON, className: "h-3.5 w-3.5" }),
                      "\u0417\u0430\u043A\u0440\u0438\u0442\u0438"
                    ]
                  }
                )
              ] })
            ] }),
            /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line-dark px-3 py-1.5 text-[10.5px] text-pewter", children: [
              /* @__PURE__ */ jsxs13("span", { children: [
                "\u0421\u0442\u0440\u043E\u043A: ",
                /* @__PURE__ */ jsx13("span", { className: "text-white", children: state.schedule })
              ] }),
              /* @__PURE__ */ jsx13("span", { className: "text-pewter/50", children: "\xB7" }),
              /* @__PURE__ */ jsx13("span", { children: loading ? "\u0447\u0438\u0442\u0430\u0454\u043C\u043E \u0456\u0441\u0442\u043E\u0440\u0456\u044E\u2026" : `${entries.length} ${entriesLabel(entries.length)} \u0432 \u0456\u0441\u0442\u043E\u0440\u0456\u0457` }),
              /* @__PURE__ */ jsxs13("div", { className: "ml-auto flex items-center gap-1", role: "group", "aria-label": "\u0429\u043E \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438", children: [
                /* @__PURE__ */ jsx13(
                  "button",
                  {
                    type: "button",
                    onClick: () => setOnlyMoves(false),
                    "aria-pressed": !onlyMoves,
                    className: onlyMoves ? TAB_OFF : TAB_ON,
                    children: "\u0423\u0441\u0456"
                  }
                ),
                /* @__PURE__ */ jsx13(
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
            /* @__PURE__ */ jsxs13("div", { className: `${PANEL_BODY} min-h-0 flex-1 overflow-y-auto px-0 py-0`, children: [
              loading ? /* @__PURE__ */ jsx13("p", { className: "px-3 py-4 text-[11.5px] text-pewter", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0456\u0441\u0442\u043E\u0440\u0456\u044E \u0431\u0430\u043D\u0435\u0440\u0430\u2026" }) : null,
              error ? /* @__PURE__ */ jsxs13("div", { className: "flex flex-wrap items-center gap-2 px-3 py-3", children: [
                /* @__PURE__ */ jsx13("p", { className: "min-w-0 flex-1 text-[11px] font-semibold leading-snug text-champagne", children: error }),
                /* @__PURE__ */ jsx13(
                  "button",
                  {
                    type: "button",
                    onClick: () => setAttempt((value) => value + 1),
                    className: TAB_ON,
                    children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435"
                  }
                )
              ] }) : null,
              !loading && !error && shown.length ? /* @__PURE__ */ jsx13(BannerHistoryList, { entries: shown }) : null,
              !loading && !error && !shown.length ? /* @__PURE__ */ jsxs13("div", { className: "px-3 py-4 text-center", children: [
                /* @__PURE__ */ jsx13("span", { className: "mx-auto grid h-9 w-9 place-items-center rounded-xl bg-gold/10 text-gold", children: /* @__PURE__ */ jsx13(AdminIcon, { paths: ICONS.journal, className: "h-4 w-4" }) }),
                /* @__PURE__ */ jsx13("p", { className: "mt-2 text-[11.5px] font-bold text-white", children: onlyMoves ? "\u041F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0439 \u0449\u0435 \u043D\u0435 \u0431\u0443\u043B\u043E" : "\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0449\u0435 \u043F\u043E\u0440\u043E\u0436\u043D\u044F" }),
                /* @__PURE__ */ jsx13("p", { className: "mx-auto mt-1 max-w-sm text-[10.5px] leading-relaxed text-pewter", children: onlyMoves ? "\u0426\u0435\u0439 \u0431\u0430\u043D\u0435\u0440 \u0449\u0435 \u0436\u043E\u0434\u043D\u043E\u0433\u043E \u0440\u0430\u0437\u0443 \u043D\u0435 \u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u043B\u0438 \u2014 \u043F\u043E\u043A\u0430\u0436\u0456\u0442\u044C \u0443\u0441\u0456 \u0437\u0430\u043F\u0438\u0441\u0438, \u0449\u043E\u0431 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u0438 \u0437\u043C\u0456\u043D\u0438." : "\u041A\u043E\u0436\u043D\u0430 \u0434\u0456\u044F \u0437 \u0431\u0430\u043D\u0435\u0440\u043E\u043C \u2014 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F, \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u044F, \u043F\u0430\u0443\u0437\u0430, \u0437\u043D\u044F\u0442\u0442\u044F, \u043A\u0456\u043D\u0435\u0446\u044C \u0441\u0442\u0440\u043E\u043A\u0443 \u2014 \u0437\u0430\u043F\u0438\u0441\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u044E\u0434\u0438 \u0441\u0430\u043C\u0430, \u0456\u0437 \u0447\u0430\u0441\u043E\u043C \u0456 \u0442\u0438\u043C, \u0449\u043E \u0441\u0430\u043C\u0435 \u0437\u043C\u0456\u043D\u0438\u043B\u043E\u0441\u044F." })
              ] }) : null
            ] }),
            /* @__PURE__ */ jsx13("footer", { className: "flex flex-wrap items-center justify-between gap-2 border-t border-line-dark bg-graphite/40 px-3 py-1.5", children: /* @__PURE__ */ jsx13("p", { className: "text-[10px] leading-snug text-pewter", children: "\u0417\u0430\u043F\u0438\u0441\u0438 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C\u0441\u044F \u0439 \u043D\u0435 \u0432\u0438\u0434\u0430\u043B\u044F\u044E\u0442\u044C\u0441\u044F \u2014 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u043B\u0438\u0448\u0430\u0454\u0442\u044C\u0441\u044F \u043D\u0430\u0432\u0456\u0442\u044C \u043F\u0456\u0441\u043B\u044F \u0437\u043D\u044F\u0442\u0442\u044F \u0437 \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457." }) })
          ]
        }
      )
    }
  );
}

// src/features/admin/bannerAds/BannerFormPanel.jsx
import { Fragment as Fragment4, jsx as jsx14, jsxs as jsxs14 } from "react/jsx-runtime";
function savedSentence(row, { queued = null } = {}) {
  if (!row) return "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E.";
  const status = bannerStatus(row, Date.now());
  const label = bannerStatusLabel(status);
  const schedule = scheduleLabel(row);
  const base = status === "active" ? `\u0411\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u2014 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043F\u0440\u043E\u0441\u0442\u043E \u0437\u0430\u0440\u0430\u0437 (${schedule}).` : status === "scheduled" ? `\u0411\u0430\u043D\u0435\u0440 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u043E\u0432\u0430\u043D\u043E, \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F ${schedule.replace(/^з /, "")}.` : status === "draft" ? "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432\u043E\u043D\u0430 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F." : status === "ready" ? (
    // «Готовий до публікації» is a state of the RECORD, not of the site:
    // the one sentence that has to survive a save is that nothing is
    // shown yet, or the owner closes the tab believing otherwise.
    "\u0417\u043C\u0456\u043D\u0438 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E. \u0411\u0430\u043D\u0435\u0440 \u043F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u043E \xAB\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457\xBB \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u0449\u0435 \u043D\u0435\u043C\u0430\u0454: \u043F\u043E\u043A\u0430\u0437 \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043A\u043D\u043E\u043F\u043A\u0438 \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB."
  ) : `\u0421\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430: ${label.toLowerCase()}. ${schedule}.`;
  if (queued && (status === "active" || status === "scheduled")) {
    return `${base} ${placeTakenMessage(queued)}`;
  }
  return base;
}
function BannerFormPanel({ bannerId = "", onSaved = null, initialNotice = "" }) {
  const navigate = useNavigate();
  const [options, setOptions] = useState7(null);
  const [optionsError, setOptionsError] = useState7("");
  const [currentId, setCurrentId] = useState7(String(bannerId || ""));
  const [banner, setBanner] = useState7(null);
  const [allBanners, setAllBanners] = useState7([]);
  const [draft, setDraft] = useState7(emptyDraft);
  const [loadingBanner, setLoadingBanner] = useState7(Boolean(bannerId));
  const [saving, setSaving] = useState7(false);
  const [errors, setErrors] = useState7({});
  const [warnings, setWarnings] = useState7({});
  const [error, setError] = useState7("");
  const [notice, setNotice] = useState7(String(initialNotice || ""));
  const [moving, setMoving] = useState7("");
  const [historyOpen, setHistoryOpen] = useState7(false);
  const [now, setNow] = useState7(() => Date.now());
  const [clock, setClock] = useState7(null);
  const [ticking, setTicking] = useState7(false);
  const pages = useMemo5(() => getSitePages(), []);
  const pageIndex = useMemo5(() => buildPagePickerIndex(pages), [pages]);
  const slots = options?.slots || [];
  const settings = options?.settings || null;
  useEffect5(() => {
    let alive = true;
    loadBannerFormOptions().then((data) => {
      if (!alive) return;
      setOptions(data);
      setOptionsError("");
    }).catch((loadError) => {
      if (!alive) return;
      setOptionsError(
        loadError?.status === 401 ? "\u0421\u0435\u0441\u0456\u044F \u043F\u0430\u043D\u0435\u043B\u0456 \u0437\u0430\u0432\u0435\u0440\u0448\u0438\u043B\u0430\u0441\u044F \u2014 \u0443\u0432\u0456\u0439\u0434\u0456\u0442\u044C \u0443 \u043F\u0430\u043D\u0435\u043B\u044C \u0449\u0435 \u0440\u0430\u0437." : String(loadError?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043C\u0456\u0441\u0446\u044F.")
      );
    });
    return () => {
      alive = false;
    };
  }, []);
  useEffect5(() => {
    let alive = true;
    if (currentId) setLoadingBanner(true);
    listBanners().then((data) => {
      if (!alive) return;
      const rows = Array.isArray(data?.banners) ? data.banners : [];
      setAllBanners(rows);
      if (!currentId) return;
      const row = rows.find((one) => String(one.id) === String(currentId)) || null;
      setBanner(row);
      setDraft(row ? draftFromBanner(row) : emptyDraft());
      if (!row) setError("\u0411\u0430\u043D\u0435\u0440 \u043D\u0435 \u0437\u043D\u0430\u0439\u0434\u0435\u043D\u043E \u2014 \u043C\u043E\u0436\u043B\u0438\u0432\u043E, \u0439\u043E\u0433\u043E \u0432\u0438\u0434\u0430\u043B\u0435\u043D\u043E. \u0417\u0430\u043F\u043E\u0432\u043D\u0456\u0442\u044C \u0444\u043E\u0440\u043C\u0443 \u0437\u0430\u043D\u043E\u0432\u043E.");
    }).catch((loadError) => {
      if (!alive) return;
      if (currentId) setError(String(loadError?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u0438 \u0431\u0430\u043D\u0435\u0440."));
    }).finally(() => {
      if (alive) setLoadingBanner(false);
    });
    return () => {
      alive = false;
    };
  }, [currentId]);
  const refreshBanners = useCallback3(() => {
    listBanners().then((data) => setAllBanners(Array.isArray(data?.banners) ? data.banners : [])).catch(() => {
    });
  }, []);
  const reloadBanner = useCallback3(async () => {
    if (!currentId) return null;
    const data = await listBanners();
    const rows = Array.isArray(data?.banners) ? data.banners : [];
    setAllBanners(rows);
    const row = rows.find((one) => String(one.id) === String(currentId)) || null;
    if (row) setBanner(row);
    return row;
  }, [currentId]);
  useEffect5(() => {
    let alive = true;
    loadBannerLifecycleStatus().then((data) => {
      if (alive) setClock(data || null);
    }).catch(() => {
      if (alive) setClock(null);
    });
    return () => {
      alive = false;
    };
  }, [currentId]);
  const checkClock = useCallback3(async () => {
    if (ticking) return;
    setTicking(true);
    setError("");
    setNotice("");
    try {
      const run = await tickBannerLifecycle();
      await reloadBanner();
      setNow(Date.now());
      loadBannerLifecycleStatus().then((data) => setClock(data || null)).catch(() => {
      });
      const activated = Number(run?.activated) || 0;
      const completed = Number(run?.completed) || 0;
      const scanned = Number(run?.scanned) || 0;
      const moved = [activated ? `\u0440\u043E\u0437\u043F\u043E\u0447\u0430\u0442\u043E \u043F\u043E\u043A\u0430\u0437: ${activated}` : "", completed ? `\u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043E: ${completed}` : ""].filter(Boolean).join(", ");
      setNotice(
        moved ? `\u0421\u0442\u0440\u043E\u043A\u0438 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E (${scanned}) \u2014 ${moved}. \u0417\u0430\u043F\u0438\u0441\u0438 \u0442\u0430 \u0456\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456.` : `\u0421\u0442\u0440\u043E\u043A\u0438 \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043D\u043E (${scanned}) \u2014 \u0437\u043C\u0456\u043D \u043D\u0435\u043C\u0430\u0454: \u0443\u0441\u0456 \u0434\u0430\u0442\u0438 \u0432\u0436\u0435 \u0432\u0456\u0434\u043F\u043E\u0432\u0456\u0434\u0430\u044E\u0442\u044C \u0441\u0442\u0430\u043D\u0443 \u0431\u0430\u043D\u0435\u0440\u0456\u0432.`
      );
    } catch (failure) {
      setError(String(failure?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u043F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0441\u0442\u0440\u043E\u043A\u0438 \u043F\u043E\u043A\u0430\u0437\u0443."));
    } finally {
      setTicking(false);
    }
  }, [ticking, reloadBanner]);
  const occupied = useMemo5(
    () => occupiedPlaces(slots, draft, allBanners, { now, selfId: currentId }),
    [slots, draft, allBanners, now, currentId]
  );
  useEffect5(() => {
    const id = setInterval(() => setNow(Date.now()), 60 * 1e3);
    return () => clearInterval(id);
  }, []);
  const setField = useCallback3((key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => prev[key] ? { ...prev, [key]: "" } : prev);
    setNotice("");
  }, []);
  const choosePage = useCallback3(
    (page) => {
      setDraft((prev) => {
        const next = { ...prev, ...pageFieldsOf(page, pageIndex) };
        const group = placeGroups(slots, next);
        const keeps = group.drawn.some((slot) => String(slot.key) === String(prev.slotKey));
        if (!keeps) next.slotKey = group.drawn.length === 1 ? group.drawn[0].key : "";
        return next;
      });
      setErrors((prev) => ({ ...prev, pageId: "", pageType: "", slotKey: "" }));
      setWarnings((prev) => prev.slotKey ? { ...prev, slotKey: "" } : prev);
      setNotice("");
    },
    [slots, pageIndex]
  );
  const chooseSlot = useCallback3((slotKey) => {
    setField("slotKey", String(slotKey || ""));
    setErrors((prev) => ({ ...prev, slotKey: "" }));
    setWarnings((prev) => prev.slotKey ? { ...prev, slotKey: "" } : prev);
  }, [setField]);
  const applyImage = useCallback3((next) => {
    setDraft((prev) => ({
      ...prev,
      imageUrl: next?.url || "",
      imageWidth: next?.width || "",
      imageHeight: next?.height || "",
      filename: next?.filename || "",
      imageFilename: next?.filename || "",
      avgColor: next?.avgColor || ""
    }));
    setErrors((prev) => ({ ...prev, imageUrl: "" }));
    setNotice("");
  }, []);
  const move = async (meta) => {
    if (!currentId || moving) return;
    if (meta.confirm && typeof window !== "undefined" && !window.confirm(meta.confirm)) return;
    setMoving(meta.id);
    setError("");
    setNotice("");
    try {
      const answer = await actOnBanner(currentId, meta.id);
      const row = answer?.banner || null;
      if (row) setBanner(row);
      setNotice(actionNotice(meta.id, row || banner, Date.now()));
      if (answer?.warning) setWarnings((prev) => ({ ...prev, slotKey: answer.warning }));
      setNow(Date.now());
      refreshBanners();
      onSaved?.(row);
    } catch (failure) {
      const message = String(failure?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u043C\u0456\u043D\u0438\u0442\u0438 \u0441\u0442\u0430\u043D \u0431\u0430\u043D\u0435\u0440\u0430.");
      setError(message);
      if (failure?.fields && Object.keys(failure.fields).length) {
        setErrors((prev) => ({ ...prev, ...failure.fields }));
      }
      if (/строк|дату завершення/i.test(message)) {
        setErrors((prev) => ({ ...prev, endsAt: message }));
      }
    } finally {
      setMoving("");
    }
  };
  const prepareReady = () => move(actionMeta("prepare"));
  const selectedPage = pageOfDraft(draft, pages);
  const selectedSlot = slotOfDraft(slots, draft.slotKey);
  const sizeGuard = sizeGuardOf(selectedSlot);
  const pageSummary = useMemo5(
    () => pageSummaryOf(draft, pageIndex),
    [draft.pageId, draft.pageType, draft.pagePath, draft.pageLabel, draft.parentCategoryLabel, pageIndex]
  );
  const scopeLine = [pageSummary?.label, selectedSlot?.name].filter(Boolean).join(" \u2192 ");
  const mode = formModeOf(banner, now);
  const labels = actionLabels(mode);
  const dirty = useMemo5(() => draftIsDirty(draft, banner), [draft, banner]);
  useEffect5(() => {
    if (!dirty) return void 0;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
      return "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const confirmLeave = useCallback3(() => {
    if (!dirty) return true;
    if (typeof window === "undefined") return true;
    return window.confirm("\u0423 \u0444\u043E\u0440\u043C\u0456 \u0454 \u043D\u0435\u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043C\u0456\u043D\u0438 \u2014 \u0432\u043E\u043D\u0438 \u0437\u043D\u0438\u043A\u043D\u0443\u0442\u044C. \u0412\u0438\u0439\u0442\u0438 \u0431\u0435\u0437 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043D\u044F?");
  }, [dirty]);
  const gate2 = useMemo5(
    () => publishChecklist(draft, {
      slots,
      settings,
      now,
      banners: allBanners,
      selfId: currentId,
      terms: options?.pricing?.terms || []
    }),
    [draft, slots, settings, now, allBanners, currentId, options]
  );
  const save = async (publish) => {
    if (saving) return;
    setError("");
    setNotice("");
    const check = problemsOf(draft, {
      slots,
      settings,
      publish,
      now: Date.now(),
      // The neighbours: a publish into a place that already draws somebody's
      // strip is not refused (a second advert queues behind the first), but it
      // is said out loud instead of failing silently on the page.
      banners: allBanners,
      selfId: currentId
    });
    setErrors(check.errors || {});
    setWarnings(check.warnings || {});
    if (!check.ok) {
      setError(
        publish ? "\u0411\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u0433\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u2014 \u0434\u0438\u0432\u0456\u0442\u044C\u0441\u044F \u043F\u0435\u0440\u0435\u043B\u0456\u043A \u043F\u0456\u0434 \u0444\u043E\u0440\u043C\u043E\u044E. \u0417\u0430\u043F\u043E\u0432\u043D\u0456\u0442\u044C \u043F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u0456 \u043F\u043E\u043B\u044F \u0430\u0431\u043E \u0437\u0431\u0435\u0440\u0435\u0436\u0456\u0442\u044C \u0439\u043E\u0433\u043E \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u043E\u044E." : "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u043F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u0456 \u043F\u043E\u043B\u044F \u2014 \u0431\u0435\u0437 \u043D\u0438\u0445 \u0431\u0430\u043D\u0435\u0440 \u043D\u0435 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F."
      );
      return;
    }
    setSaving(true);
    try {
      const payload = payloadOf(draft);
      let row = null;
      let readyDropped = false;
      let schedule = null;
      if (currentId) {
        const answer = await editBanner(currentId, payload);
        row = answer?.banner || null;
        readyDropped = Boolean(answer?.readyDropped);
        schedule = answer?.schedule || null;
        if (publish && row) {
          const status = bannerStatus(row, Date.now());
          if (status !== "active" && status !== "scheduled") {
            const moved = await actOnBanner(currentId, "publish");
            row = moved?.banner || row;
          }
        }
      } else {
        const answer = await saveBanner({ ...payload, publish: Boolean(publish) });
        row = answer?.banner || null;
        readyDropped = Boolean(answer?.readyDropped);
        if (row?.id) setCurrentId(String(row.id));
      }
      if (row) {
        setBanner(row);
        setDraft(draftFromBanner(row));
        setWarnings({});
        setErrors({});
      }
      const holder = row ? placeHolder(row, allBanners, { now: Date.now(), selfId: row.id }) : null;
      const queued = holder && !bannerOutranks(row, holder) ? holder : null;
      const clampNote = scheduleClampSentence(schedule);
      const sentence = readyDropped ? `${savedSentence(row, { queued })} \u0411\u0430\u043D\u0435\u0440 \u0431\u0443\u0432 \xAB\u0413\u043E\u0442\u043E\u0432\u0438\u0439 \u0434\u043E \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457\xBB \u2014 \u043F\u0456\u0441\u043B\u044F \u0446\u0438\u0445 \u0437\u043C\u0456\u043D \u0443\u043C\u043E\u0432 \u0431\u0440\u0430\u043A\u0443\u0454, \u0442\u043E\u0436 \u0441\u0442\u0430\u043D \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u043E \u0432 \xAB\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443\xBB.` : savedSentence(row, { queued });
      const noticeText = clampNote ? `${sentence} ${clampNote}` : sentence;
      setNotice(noticeText);
      refreshBanners();
      onSaved?.(row);
      if (!currentId && row?.id) {
        navigate(`${bannerAdsPath("banners", "form")}?id=${encodeURIComponent(row.id)}`, {
          replace: true,
          state: { notice: noticeText }
        });
      }
    } catch (saveError) {
      setErrors(saveError?.fields || {});
      setError(String(saveError?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0431\u0430\u043D\u0435\u0440."));
    } finally {
      setSaving(false);
    }
  };
  const resetDraft = () => {
    setDraft(banner ? draftFromBanner(banner) : emptyDraft());
    setErrors({});
    setWarnings({});
    setError("");
    setNotice("");
  };
  const pageError = messageOf(errors, "pageId") || messageOf(errors, "pageType");
  const slotError = messageOf(errors, "slotKey");
  const imageError = messageOf(errors, "imageUrl");
  const imageWarning = messageOf(warnings, "imageUrl");
  const refusals = problemsCount(errors);
  const busy = saving || loadingBanner || Boolean(optionsError);
  const untouched = draftIsEmpty(draft);
  return /* @__PURE__ */ jsxs14("div", { className: "min-w-0 space-y-2.5", children: [
    /* @__PURE__ */ jsxs14("header", { className: "relative overflow-hidden rounded-xl border border-line-dark bg-gradient-to-br from-graphite via-graphite/60 to-dark px-3.5 py-3 pl-4 text-white sm:px-4 sm:pl-5", children: [
      /* @__PURE__ */ jsx14(
        "span",
        {
          "aria-hidden": "true",
          className: "absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold via-primary to-brass-deep"
        }
      ),
      /* @__PURE__ */ jsxs14("div", { className: "flex flex-wrap items-start justify-between gap-2", children: [
        /* @__PURE__ */ jsxs14("div", { className: "min-w-0", children: [
          /* @__PURE__ */ jsx14("p", { className: EYEBROW, children: "\u0411\u0430\u043D\u0435\u0440\u043D\u0430 \u0440\u0435\u043A\u043B\u0430\u043C\u0430 \xB7 \u0423\u0441\u0456 \u0431\u0430\u043D\u0435\u0440\u0438" }),
          /* @__PURE__ */ jsx14("h2", { className: "mt-0.5 font-serif text-lg font-extrabold tracking-tight text-white sm:text-xl", children: currentId ? "\u0420\u0435\u0434\u0430\u0433\u0443\u0432\u0430\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430" : "\u041D\u043E\u0432\u0438\u0439 \u0431\u0430\u043D\u0435\u0440" }),
          /* @__PURE__ */ jsx14("p", { className: "mt-0.5 max-w-2xl text-[11.5px] leading-snug text-pewter", children: "\u0421\u0442\u043E\u0440\u0456\u043D\u043A\u0430, \u043C\u0456\u0441\u0446\u0435, \u043E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u2014 \u0456 \u0431\u0430\u043D\u0435\u0440 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456. \u0420\u043E\u0437\u043C\u0456\u0440\u0438 \u0431\u0435\u0440\u0443\u0442\u044C\u0441\u044F \u0437 \u043C\u0456\u0441\u0446\u044F, \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u0441\u0430\u0439\u0442 \u0437\u043D\u0456\u043C\u0430\u0454 \u0441\u0430\u043C." })
        ] }),
        /* @__PURE__ */ jsxs14("div", { className: "flex shrink-0 flex-col items-end gap-1", children: [
          dirty ? /* @__PURE__ */ jsx14(
            "span",
            {
              title: "\u0423 \u0444\u043E\u0440\u043C\u0456 \u0454 \u0437\u043C\u0456\u043D\u0438, \u044F\u043A\u0438\u0445 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u0432 \u0431\u0430\u0437\u0456. \u041D\u0430\u0442\u0438\u0441\u043D\u0456\u0442\u044C \xAB\u0417\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u0447\u0435\u0440\u043D\u0435\u0442\u043A\u0443\xBB \u0430\u0431\u043E \xAB\u041E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0432\u0430\u0442\u0438\xBB.",
              className: "inline-flex items-center gap-1 rounded-full border border-warn/50 bg-warn/15 px-2 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-champagne",
              children: "\u0404 \u043D\u0435\u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043C\u0456\u043D\u0438"
            }
          ) : banner ? /* @__PURE__ */ jsx14(
            "span",
            {
              title: "\u0424\u043E\u0440\u043C\u0430 \u0437\u0431\u0456\u0433\u0430\u0454\u0442\u044C\u0441\u044F \u0437\u0456 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0438\u043C \u0431\u0430\u043D\u0435\u0440\u043E\u043C",
              className: "inline-flex items-center gap-1 rounded-full border border-buy/40 bg-buy/15 px-2 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-white/85",
              children: "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E"
            }
          ) : null,
          /* @__PURE__ */ jsx14(
            Link3,
            {
              to: bannerAdsPath("banners", "list"),
              onClick: (event) => {
                if (confirmLeave()) return;
                event.preventDefault();
              },
              className: "text-[10px] font-semibold text-pewter transition-colors hover:text-champagne",
              children: "\u2190 \u0414\u043E \u0441\u043F\u0438\u0441\u043A\u0443 \u0431\u0430\u043D\u0435\u0440\u0456\u0432"
            }
          )
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsx14(
      BannerStateBar,
      {
        banner,
        now,
        busyId: moving,
        disabled: saving,
        onMove: move,
        onHistory: () => setHistoryOpen(true),
        onTick: checkClock,
        ticking,
        clock
      }
    ),
    optionsError ? /* @__PURE__ */ jsx14("p", { className: ERROR_TEXT, children: optionsError }) : null,
    error ? /* @__PURE__ */ jsx14("p", { className: ERROR_TEXT, children: error }) : null,
    notice ? /* @__PURE__ */ jsxs14("p", { className: "rounded-lg border border-buy/40 bg-buy/15 px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-white", children: [
      notice,
      draft.pagePath && !draft.pagePath.includes("\u2026") ? /* @__PURE__ */ jsxs14(Fragment4, { children: [
        " ",
        /* @__PURE__ */ jsx14(
          "a",
          {
            href: draft.pagePath,
            target: "_blank",
            rel: "noreferrer",
            className: "font-bold text-champagne underline decoration-gold/50 underline-offset-2 hover:text-white",
            children: "\u0412\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456"
          }
        )
      ] }) : null,
      banner ? /* @__PURE__ */ jsxs14(Fragment4, { children: [
        " ",
        /* @__PURE__ */ jsx14(
          Link3,
          {
            to: bannerAdsPath("banners", "list"),
            className: "font-bold text-champagne underline decoration-gold/50 underline-offset-2 hover:text-white",
            children: "\u041F\u043E\u0434\u0438\u0432\u0438\u0442\u0438\u0441\u044F \u0432 \u0441\u043F\u0438\u0441\u043A\u0443"
          }
        ),
        " \xB7 ",
        /* @__PURE__ */ jsxs14(
          "button",
          {
            type: "button",
            onClick: () => setHistoryOpen(true),
            className: "font-bold text-champagne underline decoration-gold/50 underline-offset-2 hover:text-white",
            children: [
              "\u0406\u0441\u0442\u043E\u0440\u0456\u044F \u0437\u043C\u0456\u043D",
              Number(banner.historyCount) > 0 ? ` \xB7 ${banner.historyCount}` : ""
            ]
          }
        )
      ] }) : null
    ] }) : null,
    /* @__PURE__ */ jsxs14("div", { className: "grid gap-2.5 lg:grid-cols-2", children: [
      /* @__PURE__ */ jsxs14("div", { className: "space-y-2.5", children: [
        /* @__PURE__ */ jsx14(
          BannerPagePicker,
          {
            pages,
            page: selectedPage,
            onSelect: choosePage,
            error: pageError,
            disabled: saving
          }
        ),
        !selectedPage && isFamilyPageId(draft.pageId) ? /* @__PURE__ */ jsxs14("p", { className: NOTE_TEXT, children: [
          "\u0426\u0435\u0439 \u0431\u0430\u043D\u0435\u0440 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E \u043D\u0430 \u0432\u0441\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0442\u0438\u043F\u0443 \xAB",
          pageTypeLabel(draft.pageType),
          "\xBB. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u043A\u043E\u043D\u043A\u0440\u0435\u0442\u043D\u0443 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u0432\u0438\u0449\u0435, \u0449\u043E\u0431 \u0437\u0432\u0443\u0437\u0438\u0442\u0438 \u043F\u043E\u043A\u0430\u0437."
        ] }) : null,
        !selectedPage && pageSummary && !isFamilyPageId(draft.pageId) ? /* @__PURE__ */ jsxs14("p", { className: WARN_TEXT, children: [
          "\u0417\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \xAB",
          pageSummary.label,
          "\xBB",
          pageSummary.path ? ` (${pageSummary.path})` : "",
          " \u2014 \u0437\u0430\u0440\u0430\u0437 \u0457\u0457 \u043D\u0435\u043C\u0430\u0454 \u0432 \u0441\u043F\u0438\u0441\u043A\u0443 \u0441\u0442\u043E\u0440\u0456\u043D\u043E\u043A \u0441\u0430\u0439\u0442\u0443. \u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0443 \u043D\u0438\u0436\u0447\u0435, \u0449\u043E\u0431 \u0431\u0430\u043D\u0435\u0440 \u043C\u0430\u0432 \u0434\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0432\u0430\u0442\u0438\u0441\u044F; \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0430 \u043D\u0430\u0437\u0432\u0430 \u043D\u0435 \u0437\u0430\u0433\u0443\u0431\u0438\u0442\u044C\u0441\u044F."
        ] }) : null,
        /* @__PURE__ */ jsx14(
          BannerSlotPicker,
          {
            slots,
            draft,
            onSelect: chooseSlot,
            error: slotError,
            warning: messageOf(warnings, "slotKey"),
            occupied,
            disabled: saving,
            pageSummary
          }
        )
      ] }),
      /* @__PURE__ */ jsxs14("div", { className: "space-y-2.5", children: [
        /* @__PURE__ */ jsx14(
          BannerDevicePreview,
          {
            slot: selectedSlot,
            error: messageOf(errors, "size"),
            warning: messageOf(warnings, "size")
          }
        ),
        /* @__PURE__ */ jsxs14("section", { className: PANEL, children: [
          /* @__PURE__ */ jsx14("header", { className: PANEL_HEAD, children: /* @__PURE__ */ jsxs14("div", { className: "min-w-0", children: [
            /* @__PURE__ */ jsx14("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 04 \xB7 \u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" }),
            /* @__PURE__ */ jsx14("h3", { className: HEAD_TITLE, children: "\u041E\u0434\u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" }),
            /* @__PURE__ */ jsx14("p", { className: HEAD_HINT, children: "\u0422\u043E\u0439 \u0441\u0430\u043C\u0438\u0439 \u0444\u0430\u0439\u043B \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0456, \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0456 \u0439 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456 \u2014 \u043E\u043A\u0440\u0435\u043C\u043E\u0457 \u043C\u043E\u0431\u0456\u043B\u044C\u043D\u043E\u0457 \u0432\u0435\u0440\u0441\u0456\u0457 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u043E." })
          ] }) }),
          /* @__PURE__ */ jsxs14("div", { className: PANEL_BODY, children: [
            /* @__PURE__ */ jsx14(
              BannerImageUploadField,
              {
                value: {
                  url: draft.imageUrl,
                  width: draft.imageWidth,
                  height: draft.imageHeight,
                  filename: draft.imageFilename
                },
                onChange: applyImage,
                settings,
                slot: selectedSlot,
                error: imageError,
                disabled: saving
              }
            ),
            imageWarning ? /* @__PURE__ */ jsx14("p", { className: WARN_TEXT, children: imageWarning }) : null
          ] })
        ] }),
        /* @__PURE__ */ jsx14(
          BannerPreviewPanel,
          {
            slot: selectedSlot,
            image: {
              url: draft.imageUrl,
              width: draft.imageWidth,
              height: draft.imageHeight,
              filename: draft.imageFilename
            },
            title: draft.title
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ jsxs14("div", { className: "grid gap-2.5 lg:grid-cols-2", children: [
      /* @__PURE__ */ jsx14(
        BannerInfoFields,
        {
          draft,
          setField,
          errors,
          saving,
          pageSummary,
          slot: selectedSlot,
          sizeGuard
        }
      ),
      /* @__PURE__ */ jsx14(
        BannerPricingBlock,
        {
          draft,
          pricing: options?.pricing || null,
          now,
          setField,
          saving,
          error: messageOf(errors, "price")
        }
      )
    ] }),
    /* @__PURE__ */ jsx14(
      BannerScheduleFields,
      {
        draft,
        setField,
        errors,
        saving,
        now,
        banner
      }
    ),
    /* @__PURE__ */ jsx14(
      BannerPublishGate,
      {
        checklist: gate2,
        saving,
        banner,
        now,
        preparing: moving === "prepare",
        onPrepare: prepareReady
      }
    ),
    /* @__PURE__ */ jsxs14("footer", { className: "sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-line-dark bg-dark/95 px-3 py-2 shadow-lg shadow-black/40", children: [
      /* @__PURE__ */ jsx14("p", { className: "min-w-0 flex-1 basis-full text-[10.5px] leading-snug text-pewter sm:basis-0", children: refusals ? /* @__PURE__ */ jsxs14("span", { className: "font-bold text-champagne", children: [
        "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u043F\u043E\u043B\u044F: ",
        refusals,
        " \u2014 \u043F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u0456 \u0443 \u0444\u043E\u0440\u043C\u0456."
      ] }) : !gate2.ready ? (
        // The gate's own words, in the bar: the last line the owner reads
        // before pressing a gold button should say what it will refuse —
        // and, just as important, whether the OTHER button still works.
        /* @__PURE__ */ jsxs14("span", { className: "font-bold text-champagne", children: [
          gate2.draftReady ? "\u0427\u0435\u0440\u043D\u0435\u0442\u043A\u0443 \u0437\u0431\u0435\u0440\u0435\u0433\u0442\u0438 \u043C\u043E\u0436\u043D\u0430. " : "\u041D\u0435 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044C\u0441\u044F, \u0434\u043E\u043A\u0438 \u043D\u0435\u043C\u0430\u0454: ",
          gate2.draftReady ? `\u0414\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u0431\u0440\u0430\u043A\u0443\u0454: ${gate2.missing.join(", ")}.` : `${gate2.draftMissing.join(", ")}.`
        ] })
      ) : scopeLine ? (
        // What this banner is, in one line, while the owner is down among the
        // dates: the page it stands on and the place on it. It is the same
        // text the picker printed, read from the same index.
        /* @__PURE__ */ jsxs14("span", { className: "block truncate", children: [
          /* @__PURE__ */ jsxs14("span", { className: "text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter/80", children: [
            "\u041F\u043E\u043A\u0430\u0437:",
            " "
          ] }),
          pageSummary ? /* @__PURE__ */ jsx14("span", { className: "font-bold text-champagne", children: pageSummary.label }) : null,
          pageSummary && selectedSlot ? /* @__PURE__ */ jsx14("span", { "aria-hidden": "true", className: "mx-1 text-gold/70", children: "\u2192" }) : null,
          selectedSlot ? /* @__PURE__ */ jsx14("span", { className: "text-white/90", children: selectedSlot.name }) : null
        ] })
      ) : labels.hint || "\u0411\u0430\u043D\u0435\u0440 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456, \u0434\u043E\u043A\u0438 \u0432\u0438 \u0439\u043E\u0433\u043E \u043D\u0435 \u043E\u043F\u0443\u0431\u043B\u0456\u043A\u0443\u0454\u0442\u0435." }),
      /* @__PURE__ */ jsx14(
        "button",
        {
          type: "button",
          onClick: () => {
            if (!confirmLeave()) return;
            navigate(bannerAdsPath("banners", "list"));
          },
          className: `${BTN_GHOST} whitespace-nowrap`,
          children: "\u0421\u043A\u0430\u0441\u0443\u0432\u0430\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsx14(
        "button",
        {
          type: "button",
          onClick: resetDraft,
          disabled: busy || untouched,
          className: `${BTN_DARK} whitespace-nowrap`,
          title: "\u041F\u043E\u0432\u0435\u0440\u043D\u0443\u0442\u0438 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u0456 \u0437\u043D\u0430\u0447\u0435\u043D\u043D\u044F",
          children: "\u0412\u0456\u0434\u043D\u043E\u0432\u0438\u0442\u0438"
        }
      ),
      /* @__PURE__ */ jsxs14(
        "button",
        {
          type: "button",
          onClick: () => save(false),
          disabled: busy,
          className: `${BTN_DARK} grow justify-center whitespace-nowrap sm:grow-0`,
          children: [
            /* @__PURE__ */ jsx14(AdminIcon, { paths: ICONS.journal, className: "h-3.5 w-3.5" }),
            saving ? "\u0417\u0431\u0435\u0440\u0456\u0433\u0430\u0454\u043C\u043E\u2026" : labels.save
          ]
        }
      ),
      /* @__PURE__ */ jsxs14(
        "button",
        {
          type: "button",
          onClick: () => save(true),
          disabled: busy,
          className: `${BTN_GOLD} grow justify-center whitespace-nowrap sm:grow-0`,
          children: [
            /* @__PURE__ */ jsx14(AdminIcon, { paths: ICONS.banners, className: "h-3.5 w-3.5" }),
            saving ? "\u0425\u0432\u0438\u043B\u0438\u043D\u043A\u0443\u2026" : labels.publish
          ]
        }
      )
    ] }),
    !options && !optionsError ? /* @__PURE__ */ jsx14("p", { className: NOTE_TEXT, children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0456 \u043C\u0456\u0441\u0446\u044F \u0441\u0430\u0439\u0442\u0443\u2026" }) : null,
    historyOpen && banner ? /* @__PURE__ */ jsx14(BannerHistoryDialog, { banner, onClose: () => setHistoryOpen(false) }) : null
  ] });
}

// ../tmp/banner-draft-63nBpH/entry.jsx
var wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element));
var gate = (props) => wrap(React.createElement(BannerPublishGate, props));
var bar = (props) => wrap(React.createElement(BannerStateBar, props));
var panel = (props) => wrap(React.createElement(BannerFormPanel, props));
export {
  bar,
  gate,
  panel
};
