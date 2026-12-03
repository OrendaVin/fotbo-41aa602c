// ../tmp/banner-preview-O3w0nH/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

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

// src/lib/bannerFit.js
var text2 = (value) => value == null ? "" : String(value).trim();
var int = (value) => Math.max(0, Math.round(Number(value) || 0));
var px = (value) => `${Math.max(1, Math.round(Number(value) || 0))}px`;
var AD_IMAGE_CLASS = "mx-auto block h-full w-full max-w-full object-contain";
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
  const background = text2(banner?.avgColor);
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

// src/features/admin/bannerAds/bannerAdsUi.js
var PANEL = "rounded-xl border border-line-dark bg-dark text-white";
var PANEL_HEAD = "flex flex-wrap items-start justify-between gap-2 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/60 to-dark px-3 py-2";
var EYEBROW = "text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold";
var HEAD_TITLE = "mt-0.5 font-serif text-[13.5px] font-extrabold tracking-tight text-white";
var HEAD_HINT = "mt-0.5 max-w-prose text-[10.5px] leading-snug text-pewter";
var PANEL_BODY = "px-3 py-2.5";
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
var DAY_MS5 = 24 * 60 * 60 * 1e3;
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
function devicesOfSlot(slot) {
  return {
    desktop: slot?.deviceDesktop !== false,
    mobile: slot?.deviceMobile !== false
  };
}

// src/features/admin/bannerSlots/BannerFitPreview.jsx
import { useEffect, useMemo, useState } from "react";

// src/lib/adBanners.js
var DAY = 24 * 60 * 60 * 1e3;
var STOREFRONT_STATUS = {
  [BANNER_STATUS.ACTIVE]: "active",
  [BANNER_STATUS.SCHEDULED]: "scheduled",
  [BANNER_STATUS.EXPIRED]: "expired"
};

// src/features/admin/bannerSlots/BannerFitPreview.jsx
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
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
    return /* @__PURE__ */ jsxs(Fragment, { children: [
      /* @__PURE__ */ jsx("span", { className: "text-[10.5px] font-bold text-champagne", children: "\u041D\u0430 \u0446\u044C\u043E\u043C\u0443 \u0435\u043A\u0440\u0430\u043D\u0456 \u043C\u0456\u0441\u0446\u0435 \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" }),
      /* @__PURE__ */ jsx("span", { className: "mt-0.5 text-[10px] leading-snug text-pewter", children: device === "mobile" ? "\u043F\u0435\u0440\u0435\u043C\u0438\u043A\u0430\u0447 Mobile \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F" : "\u043F\u0435\u0440\u0435\u043C\u0438\u043A\u0430\u0447 Desktop \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u043E \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F" })
    ] });
  }
  if (loading) {
    return /* @__PURE__ */ jsx("span", { className: "text-[10.5px] font-semibold text-pewter", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0431\u0430\u043D\u0435\u0440\u0438 \u043C\u0456\u0441\u0446\u044F\u2026" });
  }
  return /* @__PURE__ */ jsxs(Fragment, { children: [
    /* @__PURE__ */ jsx("span", { className: "text-[10.5px] font-bold text-pewter", children: "\u0411\u0430\u043D\u0435\u0440 \u0449\u0435 \u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u043E" }),
    /* @__PURE__ */ jsx("span", { className: "mt-0.5 text-[10px] leading-snug text-pewter/80", children: "\u043F\u043E\u0440\u043E\u0436\u043D\u044F \u0441\u043C\u0443\u0433\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043D\u0435 \u0437\u0430\u0439\u043C\u0430\u0454 \u043C\u0456\u0441\u0446\u044F" })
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
  const [device, setDevice] = useState(
    DEVICE_KEYS.includes(defaultDevice) ? defaultDevice : "desktop"
  );
  const fit = useMemo(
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
  return /* @__PURE__ */ jsxs("section", { className: `rounded-xl border border-line-dark bg-dark/60 px-2.5 py-2 ${className}`, children: [
    /* @__PURE__ */ jsxs("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1", children: [
      /* @__PURE__ */ jsx("h4", { className: "text-[10px] font-extrabold uppercase tracking-[0.16em] text-champagne", children: "\u041F\u043E\u043F\u0435\u0440\u0435\u0434\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
      /* @__PURE__ */ jsxs("p", { className: "text-[10px] text-pewter", children: [
        "\u043C\u0430\u043A\u0435\u0442 ",
        /* @__PURE__ */ jsx("span", { className: "font-semibold tabular-nums text-white", children: sizeLabel(size) })
      ] })
    ] }),
    /* @__PURE__ */ jsx("div", { className: "mt-1.5 flex flex-wrap items-center gap-1", role: "group", "aria-label": "\u041F\u0440\u0438\u0441\u0442\u0440\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434\u0443", children: DEVICE_KEYS.map((key) => {
      const on = key === device;
      return /* @__PURE__ */ jsxs(
        "button",
        {
          type: "button",
          onClick: () => setDevice(key),
          "aria-pressed": on,
          title: available[key] ? `\u041F\u043E\u043A\u0430\u0437\u0430\u0442\u0438, \u044F\u043A \u0431\u0430\u043D\u0435\u0440 \u0432\u0438\u0433\u043B\u044F\u0434\u0430\u0454 ${DEVICE_TITLE[key]}` : "\u041C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u0435\u043A\u0440\u0430\u043D\u0430",
          className: `${TAB2} ${on ? TAB_ON2 : TAB_OFF2}`,
          children: [
            DEVICE_LABELS[key],
            /* @__PURE__ */ jsx("span", { className: `tabular-nums ${on ? "text-gold" : "text-pewter/80"}`, children: available[key] && boxes[key] ? `${boxes[key].width}px` : "\u2014" })
          ]
        },
        key
      );
    }) }),
    /* @__PURE__ */ jsxs("div", { className: "mt-2", style: { maxWidth: `${Math.round(share * 100)}%` }, children: [
      /* @__PURE__ */ jsx(
        "div",
        {
          className: "relative overflow-hidden rounded-lg border border-line-dark bg-graphite",
          style: shown && imageUrl ? frameStyle : { ...frameStyle, minHeight: 56 },
          children: shown && imageUrl ? (
            // The engine's own picture class: `object-contain`, `max-w-full` and
            // no fixed width — the whole creative is visible, never cropped and
            // never stretched, whatever shape it has. Its inline `max-width` is
            // the file's own pixels, so a small file is not blown up.
            /* @__PURE__ */ jsx(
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
          ) : /* @__PURE__ */ jsx("div", { className: "grid h-full place-items-center px-2 text-center", children: /* @__PURE__ */ jsx("div", { className: "flex flex-col items-center py-1", children: /* @__PURE__ */ jsx(EmptyFrame, { device, available: shown, loading: imageLoading }) }) })
        }
      ),
      /* @__PURE__ */ jsxs("p", { className: "mt-1 flex flex-wrap items-baseline gap-x-1.5 text-[10px] text-pewter", children: [
        /* @__PURE__ */ jsx("span", { className: "font-semibold tabular-nums text-white", children: shown && box ? sizeLabel(box) : "\u2014" }),
        /* @__PURE__ */ jsx("span", { children: device === "desktop" ? `\u043A\u043E\u043B\u043E\u043D\u043A\u0430 \u0441\u0430\u0439\u0442\u0443 ${DEVICE_REFERENCE_WIDTH.desktop} px` : device === "tablet" ? `\u0448\u0438\u0440\u0438\u043D\u0430 \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0430 ${DEVICE_REFERENCE_WIDTH.tablet} px` : `\u0448\u0438\u0440\u0438\u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 ${DEVICE_REFERENCE_WIDTH.mobile} px` })
      ] }),
      imageUrl && showImageState ? /* @__PURE__ */ jsx(
        "p",
        {
          className: `mt-0.5 text-[10px] font-semibold leading-snug ${imageLive ? "text-gold" : "text-warn"}`,
          children: imageLive ? "\u0426\u0435\u0439 \u0431\u0430\u043D\u0435\u0440 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0432 \u043C\u0456\u0441\u0446\u0456 \u0437\u0430\u0440\u0430\u0437." : "\u0411\u0430\u043D\u0435\u0440 \u0443 \u043C\u0456\u0441\u0446\u0456 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0438\u0439 \u0430\u0431\u043E \u0439\u043E\u0433\u043E \u0441\u0442\u0440\u043E\u043A \u043C\u0438\u043D\u0443\u0432 \u2014 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0439\u043E\u0433\u043E \u043D\u0435 \u0432\u0438\u0434\u043D\u043E."
        }
      ) : null
    ] }),
    /* @__PURE__ */ jsx("ul", { className: "mt-1.5 grid grid-cols-3 gap-1", children: DEVICE_KEYS.map((key) => /* @__PURE__ */ jsxs(
      "li",
      {
        className: `rounded-md border px-1.5 py-1 ${key === device ? "border-gold/40 bg-gold/[0.07]" : "border-line-dark bg-graphite/40"}`,
        children: [
          /* @__PURE__ */ jsx("span", { className: "block text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: DEVICE_LABELS[key] }),
          /* @__PURE__ */ jsx("span", { className: "mt-0.5 block text-[10.5px] font-semibold tabular-nums text-white", children: available[key] && boxes[key] ? sizeLabel(boxes[key]) : "\u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" })
        ]
      },
      key
    )) }),
    /* @__PURE__ */ jsxs("p", { className: "mt-1.5 text-[10px] leading-snug text-pewter", children: [
      fitModeLabel(size?.fitMode),
      " \u2014 ",
      fitModeHint(size?.fitMode),
      ceiling > 0 && size?.fitMode !== "fill-width" ? ` \u0412\u0438\u0441\u043E\u0442\u0430 \u043E\u0431\u043C\u0435\u0436\u0435\u043D\u0430 ${ceiling} px, \u0442\u043E\u043C\u0443 \u043D\u0430 \u0448\u0438\u0440\u043E\u043A\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u0430\u043D\u0435 \u0432\u0443\u0436\u0447\u0438\u043C \u2014 \u0437\u0430\u0442\u0435 \u0439\u043E\u0433\u043E \u0432\u0438\u0434\u043D\u043E \u0446\u0456\u043B\u043A\u043E\u043C.` : "",
      " ",
      "\u041E\u0434\u043D\u0435 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0435\u043D\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u043C\u0430\u0441\u0448\u0442\u0430\u0431\u0443\u0454\u0442\u044C\u0441\u044F \u0441\u0430\u043C\u0435: \u0434\u0440\u0443\u0433\u0435 \u0444\u043E\u0442\u043E \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0435."
    ] }),
    /* @__PURE__ */ jsx("p", { className: "mt-0.5 text-[10px] leading-snug text-pewter/80", children: "\u0420\u0430\u043C\u043A\u0443, \u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044E \u0439 \u0442\u0440\u0438 \u043C\u0435\u0436\u0456 \u0440\u0430\u0445\u0443\u0454 \u0442\u043E\u0439 \u0441\u0430\u043C\u0438\u0439 \u043C\u043E\u0434\u0443\u043B\u044C, \u0449\u043E \u043C\u0430\u043B\u044E\u0454 \u0441\u043C\u0443\u0433\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u0441\u0430\u0439\u0442\u0443 \u2014 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043D\u0435 \u043C\u043E\u0436\u0435 \u043F\u043E\u043A\u0430\u0437\u0430\u0442\u0438 \u0456\u043D\u0448\u0435, \u043D\u0456\u0436 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u044C \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447." })
  ] });
}

// src/features/admin/bannerAds/BannerPreviewPanel.jsx
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var shareLabel = (share) => `${Math.max(1, Math.round((Number(share) || 0) * 100))}%`;
function DeviceFitRow({ row, available = true }) {
  const { device, box, picture, bandWidth, share, pictureKnown } = row;
  return /* @__PURE__ */ jsxs2("li", { className: "rounded-md border border-line-dark bg-graphite/40 px-1.5 py-1", children: [
    /* @__PURE__ */ jsx2("span", { className: "block text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter", children: DEVICE_LABELS[device] }),
    /* @__PURE__ */ jsx2("span", { className: "mt-0.5 block text-[10.5px] font-semibold tabular-nums text-white", children: available ? picture ? `${sizeLabel(picture)} \u0443 \u0441\u043C\u0443\u0437\u0456` : "\u2014" : "\u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F" }),
    /* @__PURE__ */ jsx2("span", { className: "mt-0.5 block text-[9.5px] leading-snug text-pewter", children: !available ? "\u043C\u0456\u0441\u0446\u0435 \u0432\u0438\u043C\u043A\u043D\u0435\u043D\u0435 \u0434\u043B\u044F \u0446\u044C\u043E\u0433\u043E \u0435\u043A\u0440\u0430\u043D\u0430 \u0432 \u043D\u0430\u043B\u0430\u0448\u0442\u0443\u0432\u0430\u043D\u043D\u044F\u0445 \u043C\u0456\u0441\u0446\u044F" : picture && box ? !pictureKnown ? `\u0441\u043C\u0443\u0433\u0430 ${sizeLabel(box)} \xB7 \u0440\u043E\u0437\u043C\u0456\u0440 \u0444\u0430\u0439\u043B\u0443 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E` : bandWidth > 0 ? `\u0441\u043C\u0443\u0433\u0430 ${sizeLabel(box)} \xB7 ${shareLabel(share)} \u0448\u0438\u0440\u0438\u043D\u0438, \u043F\u043E\u043B\u044F \u043F\u043E ${bandWidth} px` : `\u0441\u043C\u0443\u0433\u0430 ${sizeLabel(box)} \xB7 \u0431\u0435\u0437 \u043F\u043E\u043B\u0456\u0432` : "\u0440\u043E\u0437\u043C\u0456\u0440 \u043C\u0456\u0441\u0446\u044F \u043D\u0435 \u0437\u0430\u0434\u0430\u043D\u043E" })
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
    return /* @__PURE__ */ jsx2("section", { className: PANEL, children: /* @__PURE__ */ jsx2("header", { className: PANEL_HEAD, children: /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
      /* @__PURE__ */ jsx2("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 05 \xB7 \u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
      /* @__PURE__ */ jsx2("h3", { className: HEAD_TITLE, children: "\u041E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u2014 \u0442\u0440\u0438 \u0435\u043A\u0440\u0430\u043D\u0438" }),
      /* @__PURE__ */ jsx2("p", { className: HEAD_HINT, children: "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F, \u0449\u043E\u0439\u043D\u043E \u0431\u0443\u0434\u0435 \u043E\u0431\u0440\u0430\u043D\u0435 \u0440\u0435\u043A\u043B\u0430\u043C\u043D\u0435 \u043C\u0456\u0441\u0446\u0435: \u0440\u0430\u043C\u043A\u0430 \u043C\u0430\u043B\u044E\u0454\u0442\u044C\u0441\u044F \u0437 \u0439\u043E\u0433\u043E \u0440\u043E\u0437\u043C\u0456\u0440\u0456\u0432, \u0430 \u043D\u0435 \u0437 \u0432\u0438\u0433\u0430\u0434\u0430\u043D\u0438\u0445." })
    ] }) }) });
  }
  return /* @__PURE__ */ jsxs2("section", { className: PANEL, children: [
    /* @__PURE__ */ jsxs2("header", { className: PANEL_HEAD, children: [
      /* @__PURE__ */ jsxs2("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx2("p", { className: EYEBROW, children: "\u041A\u0440\u043E\u043A 05 \xB7 \u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
        /* @__PURE__ */ jsx2("h3", { className: HEAD_TITLE, children: "\u041E\u0434\u0438\u043D \u0444\u0430\u0439\u043B \u2014 \u0442\u0440\u0438 \u0435\u043A\u0440\u0430\u043D\u0438" }),
        /* @__PURE__ */ jsx2("p", { className: HEAD_HINT, children: "\u0422\u043E\u0439 \u0441\u0430\u043C\u0438\u0439 \u0444\u0430\u0439\u043B \u043D\u0430 \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0456, \u043F\u043B\u0430\u043D\u0448\u0435\u0442\u0456 \u0439 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456. \u041E\u043A\u0440\u0435\u043C\u043E\u0433\u043E \u043C\u043E\u0431\u0456\u043B\u044C\u043D\u043E\u0433\u043E \u043C\u0430\u043A\u0435\u0442\u0430 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u043E \u2014 \u0441\u0430\u0439\u0442 \u0437\u043C\u0435\u043D\u0448\u0443\u0454 \u0446\u0435\u0439." })
      ] }),
      filename ? /* @__PURE__ */ jsx2("p", { className: "min-w-0 max-w-[45%] shrink-0 text-right", children: /* @__PURE__ */ jsx2("span", { className: CHIP_QUIET, title: filename, children: filename }) }) : null
    ] }),
    /* @__PURE__ */ jsxs2("div", { className: PANEL_BODY, children: [
      url ? /* @__PURE__ */ jsxs2("p", { className: "mb-1.5 flex flex-wrap items-baseline gap-x-2 text-[10px] text-pewter", children: [
        /* @__PURE__ */ jsx2("span", { className: "font-bold text-champagne", children: "\u0412\u0430\u0448 \u0444\u0430\u0439\u043B:" }),
        /* @__PURE__ */ jsx2("span", { className: "tabular-nums text-white", children: known ? `${width} \xD7 ${height} px` : "\u0440\u043E\u0437\u043C\u0456\u0440 \u043D\u0435 \u0432\u0438\u0437\u043D\u0430\u0447\u0435\u043D\u043E" }),
        known ? /* @__PURE__ */ jsxs2("span", { children: [
          "\u043F\u0440\u043E\u043F\u043E\u0440\u0446\u0456\u044F ",
          (width / height).toFixed(2),
          " : 1 \xB7 \u043C\u0456\u0441\u0446\u0435",
          " ",
          sizeLabel(guard.size)
        ] }) : null
      ] }) : /* @__PURE__ */ jsx2("p", { className: `${NOTE_TEXT} mt-0`, children: "\u0424\u0430\u0439\u043B \u0449\u0435 \u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E \u2014 \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0442\u0435 \u0439\u043E\u0433\u043E \u0432 \u043A\u0440\u043E\u0446\u0456 04, \u0456 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043E\u043D\u043E\u0432\u0438\u0442\u044C\u0441\u044F \u0441\u0430\u043C. \u041F\u043E\u043A\u0438 \u0444\u0430\u0439\u043B\u0443 \u043D\u0435\u043C\u0430\u0454, \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F." }),
      /* @__PURE__ */ jsx2("div", { className: "mt-1.5", children: /* @__PURE__ */ jsx2(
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
      url && known && rows.length ? /* @__PURE__ */ jsx2("ul", { className: "mt-1.5 grid gap-1 sm:grid-cols-3", children: rows.map((row) => /* @__PURE__ */ jsx2(
        DeviceFitRow,
        {
          row,
          available: Boolean(available[row.device])
        },
        row.device
      )) }) : null,
      guard.state === "unset" ? /* @__PURE__ */ jsx2("p", { className: NOTE_TEXT, children: guard.message }) : null,
      url ? /* @__PURE__ */ jsx2("p", { className: NOTE_TEXT, children: "\u041F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043F\u043E\u043A\u0430\u0437\u0443\u0454 \u0444\u0430\u0439\u043B, \u044F\u043A\u0438\u0439 \u0432\u0438 \u043E\u0431\u0440\u0430\u043B\u0438 \u0437\u0430\u0440\u0430\u0437. \u041D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0432\u0456\u043D \u0437\u2019\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0432 \u0446\u044C\u043E\u043C\u0443 \u043C\u0456\u0441\u0446\u0456 \u043F\u0456\u0441\u043B\u044F \u043F\u0443\u0431\u043B\u0456\u043A\u0430\u0446\u0456\u0457 \u2014 \u0456 \u0437\u043D\u0438\u043A\u043D\u0435 \u0441\u0430\u043C, \u043A\u043E\u043B\u0438 \u0441\u0442\u0440\u043E\u043A \u043F\u043E\u043A\u0430\u0437\u0443 \u043C\u0438\u043D\u0435." }) : null
    ] })
  ] });
}

// ../tmp/banner-preview-O3w0nH/entry.jsx
var draw = (props) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(BannerPreviewPanel, props)));
export {
  draw
};
