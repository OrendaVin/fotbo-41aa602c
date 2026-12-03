// ../tmp/banner-contact-viSTYj/entry.jsx
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

// src/features/advertising/BannerOrderForm.jsx
import { useEffect as useEffect2, useMemo as useMemo2, useRef as useRef2, useState as useState3 } from "react";
import { Link } from "react-router-dom";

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

// src/services/bannerOrdersApi.js
async function postForm(path, formData) {
  const token2 = getStoredToken();
  const response = await fetch(`/api${path}`, {
    method: "POST",
    headers: {
      ...token2 ? { Authorization: `Bearer ${token2}` } : {},
      ...deviceHeaders()
    },
    body: formData
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.error || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0444\u0430\u0439\u043B");
    error.status = response.status;
    throw error;
  }
  return data;
}
function createBannerOrder(input) {
  return sessionRequest("/product-banner/orders", { method: "POST", body: input });
}
function uploadBannerImage(file) {
  const form = new FormData();
  form.append("file", file);
  return postForm("/product-banner/upload", form);
}
var adminRequest = (path, options = {}) => apiRequest(path, {
  ...options,
  headers: {
    ...authHeader(),
    ...options.body ? { "Content-Type": "application/json" } : {}
  }
});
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

// src/lib/format.js
var ONLINE_WINDOW_MS = 2 * 60 * 1e3;
var UA_PHONE_PREFIX = "+380";
function uaPhoneDigits(value) {
  let rest = String(value || "").replace(/\D/g, "");
  if (rest.startsWith("380")) rest = rest.slice(3);
  else if (rest.startsWith("38")) rest = rest.slice(2);
  else if (rest.startsWith("0")) rest = rest.slice(1);
  return rest.slice(0, 9);
}
function formatUaPhone(value) {
  const digits = uaPhoneDigits(value);
  const groups = [digits.slice(0, 2), digits.slice(2, 5), digits.slice(5, 7), digits.slice(7, 9)].filter(Boolean).join(" ");
  return groups ? `${UA_PHONE_PREFIX} ${groups}` : `${UA_PHONE_PREFIX} `;
}

// src/lib/contactForm.js
var PHONE_PREFIX = "+380";
var PHONE_DIGITS = 9;
var NAME_MIN = 2;
var NAME_MAX = 120;
var EMAIL_MAX = 160;
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
var CONTACT_ERRORS = {
  customerName: "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u0456\u043C\u2019\u044F \u0442\u0430 \u043F\u0440\u0456\u0437\u0432\u0438\u0449\u0435 \u2014 \u0449\u043E\u043D\u0430\u0439\u043C\u0435\u043D\u0448\u0435 2 \u043B\u0456\u0442\u0435\u0440\u0438.",
  phone: "\u041D\u043E\u043C\u0435\u0440 \u043D\u0435\u043F\u043E\u0432\u043D\u0438\u0439: \u043F\u0456\u0441\u043B\u044F +380 \u043C\u0430\u0454 \u0431\u0443\u0442\u0438 9 \u0446\u0438\u0444\u0440 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, 67 123 45 67.",
  email: "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043F\u043E\u0448\u0442\u0443 \u0443 \u0444\u043E\u0440\u043C\u0430\u0442\u0456 name@example.com \u2014 \u043D\u0430 \u043D\u0435\u0457 \u043F\u0440\u0438\u0439\u0434\u0435 \u043D\u043E\u043C\u0435\u0440 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F."
};
var phoneDigits = (value) => uaPhoneDigits(value);
function phoneEntry(value) {
  return formatUaPhone(value).slice(PHONE_PREFIX.length).trim();
}
function phoneText(value) {
  const digits = phoneDigits(value);
  return digits && digits.length === PHONE_DIGITS ? formatUaPhone(digits) : "";
}
function phoneFromInput(text) {
  const digits = phoneDigits(text);
  return digits ? formatUaPhone(digits) : "";
}
var phoneComplete = (value) => phoneDigits(value).length === PHONE_DIGITS;
var phoneDigitsLeft = (value) => Math.max(0, PHONE_DIGITS - phoneDigits(value).length);
function phoneTelHref(value) {
  const digits = phoneDigits(value);
  return digits ? `tel:+380${digits}` : "";
}
function validateBuyerPhone(value) {
  return phoneComplete(value) ? "" : CONTACT_ERRORS.phone;
}
function normalizeBuyerName(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
}
function validateBuyerName(value) {
  const name = normalizeBuyerName(value);
  if (name.length < NAME_MIN) return CONTACT_ERRORS.customerName;
  if (!/\p{L}/u.test(name)) return CONTACT_ERRORS.customerName;
  return "";
}
function normalizeBuyerEmail(value) {
  return String(value ?? "").trim().toLowerCase().slice(0, EMAIL_MAX);
}
function validateBuyerEmail(value) {
  return EMAIL_RE.test(normalizeBuyerEmail(value)) ? "" : CONTACT_ERRORS.email;
}
function validateBuyerContacts(record = {}) {
  const source = record || {};
  const customerName = normalizeBuyerName(source.customerName ?? source.name);
  const phone = phoneText(source.phone);
  const email = normalizeBuyerEmail(source.email);
  const errors = {};
  const nameError = validateBuyerName(customerName);
  if (nameError) errors.customerName = nameError;
  const phoneError = validateBuyerPhone(source.phone);
  if (phoneError) errors.phone = phoneError;
  const emailError = validateBuyerEmail(email);
  if (emailError) errors.email = emailError;
  const first = ["customerName", "phone", "email"].find((key) => errors[key]) || "";
  return {
    ok: !first,
    error: first ? errors[first] : "",
    errors,
    value: { customerName, phone, email }
  };
}

// src/components/ui/PromoPrice.jsx
import { jsx, jsxs } from "react/jsx-runtime";
var money = (value) => `${Math.round(Number(value) || 0).toLocaleString("uk-UA")} \u20B4`;
function PromoPrice({
  basePrice = 0,
  price = 0,
  saving = 0,
  tone = "price",
  size = "sm",
  className = ""
}) {
  const base = Math.max(0, Math.round(Number(basePrice) || 0));
  const final = Math.max(0, Math.round(Number(price) || 0));
  const saved = Math.max(0, Math.round(Number(saving) || 0));
  const plain = saved <= 0 || base <= final;
  const amountClass = size === "md" ? "text-[15px]" : "text-[13px]";
  const baseClass = size === "md" ? "text-[12px]" : "text-[11px]";
  const chipClass = size === "md" ? "text-[10.5px] px-1.5 py-[2px]" : "text-[9.5px] px-1.5 py-[1px]";
  const toneClass = tone === "buy" ? "text-buy" : tone === "primary" ? "text-primary" : "text-price";
  return /* @__PURE__ */ jsxs("span", { className: `inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${className}`, children: [
    !plain && /* @__PURE__ */ jsx(
      "s",
      {
        className: `font-sans font-semibold tabular-nums text-text-muted/70 decoration-text-muted/50 ${baseClass}`,
        children: money(base)
      }
    ),
    /* @__PURE__ */ jsx("span", { className: `font-sans font-extrabold tabular-nums ${amountClass} ${toneClass}`, children: money(final) }),
    !plain && /* @__PURE__ */ jsxs(
      "span",
      {
        className: `inline-flex items-center rounded-full bg-buy/10 font-bold tabular-nums text-buy ${chipClass}`,
        title: "\u0415\u043A\u043E\u043D\u043E\u043C\u0456\u044F \u0437\u0430 \u0430\u043A\u0446\u0456\u0454\u044E",
        children: [
          "\u2212",
          money(saved)
        ]
      }
    )
  ] });
}
function PromoNote({ title = "", endsLabel = "", saving = 0, className = "" }) {
  const saved = Math.max(0, Math.round(Number(saving) || 0));
  if (saved <= 0) return null;
  const parts = [title ? `\u0410\u043A\u0446\u0456\u044F \xAB${title}\xBB` : "\u0410\u043A\u0446\u0456\u044F", endsLabel ? `\u0434\u0456\u0454 ${endsLabel}` : ""].filter(
    Boolean
  );
  return /* @__PURE__ */ jsxs(
    "p",
    {
      className: `font-sans text-[10.5px] leading-snug text-text-muted ${className}`,
      children: [
        parts.join(" \xB7 "),
        ", \u0434\u0430\u043B\u0456 \u2014 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0446\u0456\u043D\u0430."
      ]
    }
  );
}

// src/components/ui/PhoneField.jsx
import { jsx as jsx2, jsxs as jsxs2 } from "react/jsx-runtime";
var TONES = {
  // Світла форма сайту (рекламне замовлення, оформлення покупки).
  site: {
    frame: "border-line bg-bg/60 focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/15",
    invalid: "border-accent/60 focus-within:border-accent focus-within:ring-accent/15",
    prefix: "text-text-muted",
    input: "text-text placeholder:text-text-muted/60"
  },
  // Тёмна панель адміністратора.
  panel: {
    frame: "border-line bg-bg focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20",
    invalid: "border-danger/60 focus-within:border-danger focus-within:ring-danger/20",
    prefix: "text-text-muted",
    input: "text-text placeholder:text-text-muted/60"
  }
};
function PhoneField({
  id,
  value = "",
  onChange,
  error = "",
  hint = "",
  disabled = false,
  required = false,
  tone = "site",
  autoComplete = "tel",
  placeholder = "67 123 45 67",
  label = "\u041D\u043E\u043C\u0435\u0440 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0443",
  describedBy = "",
  className = ""
}) {
  const skin = TONES[tone] || TONES.site;
  const digitsLeft = phoneDigitsLeft(value);
  const complete = phoneComplete(value);
  function handleChange(event) {
    onChange?.(phoneFromInput(event.target.value));
  }
  return /* @__PURE__ */ jsxs2("div", { className, children: [
    /* @__PURE__ */ jsxs2(
      "div",
      {
        className: `flex items-stretch overflow-hidden rounded-lg border transition-colors ${error ? skin.invalid : skin.frame} ${disabled ? "opacity-60" : ""}`,
        children: [
          /* @__PURE__ */ jsx2(
            "span",
            {
              "aria-hidden": "true",
              className: `grid shrink-0 select-none place-items-center border-r border-line/80 px-2.5 font-sans text-[14px] font-semibold tabular-nums tracking-[0.02em] ${skin.prefix}`,
              children: "+380"
            }
          ),
          /* @__PURE__ */ jsx2(
            "input",
            {
              id,
              type: "tel",
              inputMode: "numeric",
              autoComplete,
              required,
              disabled,
              value: phoneEntry(value),
              onChange: handleChange,
              placeholder,
              "aria-label": label ? `${label} \u043F\u0456\u0441\u043B\u044F \u043A\u043E\u0434\u0443 +380` : void 0,
              "aria-invalid": error ? "true" : void 0,
              "aria-describedby": describedBy || void 0,
              maxLength: 11,
              className: `min-w-0 flex-1 bg-transparent px-2.5 py-2 font-sans text-[14px] tabular-nums tracking-[0.02em] outline-none ${skin.input}`
            }
          ),
          complete || digitsLeft < 9 ? /* @__PURE__ */ jsx2(
            "span",
            {
              "aria-hidden": "true",
              className: `grid shrink-0 place-items-center pr-2.5 font-sans text-[10.5px] font-bold tabular-nums ${complete ? "text-buy" : "text-text-muted/70"}`,
              children: complete ? "\u2713" : `${digitsLeft}`
            }
          ) : null
        ]
      }
    ),
    error ? null : hint ? /* @__PURE__ */ jsx2("p", { id: describedBy || void 0, className: "mt-1 font-sans text-[11px] leading-snug text-text-muted", children: hint }) : null
  ] });
}

// src/features/advertising/useBannerQuote.js
import { useCallback, useEffect, useMemo, useState } from "react";

// src/lib/listingTiers.js
var DAY_MS = 24 * 60 * 60 * 1e3;

// src/lib/promotions.js
var DAY_MS2 = 24 * 60 * 60 * 1e3;

// src/features/advertising/useBannerQuote.js
var moneyLabel = (value) => `${Math.max(0, Math.round(Number(value) || 0)).toLocaleString("uk-UA")} \u20B4`;

// src/features/advertising/BannerTermPicker.jsx
import { Fragment, jsx as jsx3, jsxs as jsxs3 } from "react/jsx-runtime";
var rowsWord = (count) => {
  const value = Math.max(0, Math.round(Number(count) || 0));
  const mod10 = value % 10;
  const mod100 = value % 100;
  if (mod10 === 1 && mod100 !== 11) return `${value} \u0432\u0430\u0440\u0456\u0430\u043D\u0442`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${value} \u0432\u0430\u0440\u0456\u0430\u043D\u0442\u0438`;
  return `${value} \u0432\u0430\u0440\u0456\u0430\u043D\u0442\u0456\u0432`;
};
function PriceMark({ basePrice = 0, price = 0, saving = 0 }) {
  const discounted = saving > 0 && basePrice > price;
  return /* @__PURE__ */ jsxs3("span", { className: "mt-1 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5", children: [
    discounted && /* @__PURE__ */ jsx3("s", { className: "font-sans text-[10.5px] font-semibold tabular-nums text-text-muted/70 decoration-text-muted/50", children: moneyLabel(basePrice) }),
    /* @__PURE__ */ jsx3(
      "span",
      {
        className: `font-sans text-[15px] font-extrabold leading-none tabular-nums ${discounted ? "text-buy" : "text-price"}`,
        children: moneyLabel(price)
      }
    ),
    discounted && /* @__PURE__ */ jsxs3("span", { className: "inline-flex items-center rounded-full bg-buy/10 px-1.5 py-[1px] font-sans text-[9.5px] font-bold tabular-nums text-buy", children: [
      "\u2212",
      moneyLabel(saving)
    ] })
  ] });
}
function Skeleton() {
  return /* @__PURE__ */ jsx3("div", { className: "mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4", children: Array.from({ length: 4 }).map((_, index) => /* @__PURE__ */ jsx3(
    "div",
    {
      className: "h-[58px] animate-pulse rounded-lg border border-line bg-bg/70"
    },
    index
  )) });
}
function BannerTermPicker({
  terms = [],
  value = 0,
  onChange,
  loading = false,
  error = "",
  onRetry,
  disabled = false,
  idPrefix = "banner-term"
}) {
  const rows = Array.isArray(terms) ? terms : [];
  const selected = rows.find((term) => term.days === Number(value)) || null;
  return /* @__PURE__ */ jsxs3("div", { children: [
    /* @__PURE__ */ jsxs3("div", { className: "flex flex-wrap items-baseline justify-between gap-2", children: [
      /* @__PURE__ */ jsxs3("p", { className: "font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted", children: [
        "\u0421\u0442\u0440\u043E\u043A \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F",
        /* @__PURE__ */ jsx3("span", { className: "text-accent", children: " *" })
      ] }),
      rows.length > 0 && /* @__PURE__ */ jsxs3("p", { className: "font-sans text-[10.5px] font-semibold text-text-muted", children: [
        rowsWord(rows.length),
        " \xB7 \u0446\u0456\u043D\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0430 \u043D\u0430 \u0441\u044C\u043E\u0433\u043E\u0434\u043D\u0456"
      ] })
    ] }),
    loading ? /* @__PURE__ */ jsx3(Skeleton, {}) : error ? /* @__PURE__ */ jsxs3("div", { className: "mt-2 rounded-lg border border-sold/30 bg-sold/[0.06] px-3 py-2.5", children: [
      /* @__PURE__ */ jsx3("p", { className: "font-sans text-[12px] leading-relaxed text-sold", children: error }),
      onRetry && /* @__PURE__ */ jsx3(
        "button",
        {
          type: "button",
          onClick: onRetry,
          className: "mt-2 rounded-lg border border-sold/40 bg-surface px-3 py-1.5 font-sans text-[11px] font-bold text-sold transition-colors hover:bg-sold/10",
          children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435"
        }
      )
    ] }) : rows.length === 0 ? /* @__PURE__ */ jsx3("p", { className: "mt-2 rounded-lg border border-line bg-bg/70 px-3 py-2.5 font-sans text-[12px] leading-relaxed text-text-muted", children: "\u0421\u0442\u0440\u043E\u043A\u0438 \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u0437\u0430\u0440\u0430\u0437 \u043D\u0435 \u043F\u0440\u043E\u0434\u0430\u044E\u0442\u044C\u0441\u044F. \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u043F\u0456\u0437\u043D\u0456\u0448\u0435 \u0430\u0431\u043E \u043D\u0430\u043F\u0438\u0448\u0456\u0442\u044C \u043D\u0430\u043C." }) : /* @__PURE__ */ jsxs3(Fragment, { children: [
      /* @__PURE__ */ jsx3(
        "div",
        {
          role: "radiogroup",
          "aria-label": "\u0421\u0442\u0440\u043E\u043A \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430",
          className: "mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4",
          children: rows.map((term) => {
            const active = term.days === Number(value);
            return /* @__PURE__ */ jsxs3(
              "button",
              {
                type: "button",
                role: "radio",
                "aria-checked": active,
                disabled,
                onClick: () => onChange?.(term.days),
                className: `group flex min-w-0 flex-col rounded-lg border px-2.5 py-2 text-left transition-all duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${active ? "border-primary bg-primary/[0.07] shadow-sm shadow-primary/15" : "border-line bg-surface hover:border-primary/45 hover:bg-primary/[0.03]"}`,
                children: [
                  /* @__PURE__ */ jsxs3("span", { className: "flex items-center justify-between gap-1", children: [
                    /* @__PURE__ */ jsx3(
                      "span",
                      {
                        className: `truncate font-sans text-[12px] font-bold leading-tight ${active ? "text-primary" : "text-text"}`,
                        children: term.label
                      }
                    ),
                    term.hasDiscount && /* @__PURE__ */ jsx3(
                      "span",
                      {
                        "aria-label": "\u0414\u0456\u0454 \u0430\u043A\u0446\u0456\u044F",
                        title: term.promotionTitle ? `\u0410\u043A\u0446\u0456\u044F \xAB${term.promotionTitle}\xBB` : "\u0414\u0456\u0454 \u0430\u043A\u0446\u0456\u044F",
                        className: "shrink-0 rounded-full bg-buy/10 px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-[0.08em] text-buy",
                        children: "\u0430\u043A\u0446\u0456\u044F"
                      }
                    )
                  ] }),
                  /* @__PURE__ */ jsx3(
                    PriceMark,
                    {
                      basePrice: term.basePrice,
                      price: term.price,
                      saving: term.saving
                    }
                  )
                ]
              },
              `${idPrefix}-${term.days}`
            );
          })
        }
      ),
      selected ? selected.hasDiscount ? /* @__PURE__ */ jsxs3("p", { className: "mt-2 rounded-lg border border-buy/25 bg-buy/[0.06] px-2.5 py-2 font-sans text-[11px] leading-snug text-buy", children: [
        selected.promotionTitle ? `\u0410\u043A\u0446\u0456\u044F \xAB${selected.promotionTitle}\xBB` : "\u0410\u043A\u0446\u0456\u044F",
        ": \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0446\u0456\u043D\u0430 ",
        moneyLabel(selected.basePrice),
        ", \u0437\u0430\u0440\u0430\u0437",
        " ",
        moneyLabel(selected.price),
        " \u2014 \u0435\u043A\u043E\u043D\u043E\u043C\u0456\u044F ",
        moneyLabel(selected.saving),
        selected.endsLabel ? `. \u0414\u0456\u0454 ${selected.endsLabel}, \u0434\u0430\u043B\u0456 \u0437\u043D\u043E\u0432\u0443 \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0446\u0456\u043D\u0430.` : ". \u041F\u0456\u0441\u043B\u044F \u0437\u0430\u0432\u0435\u0440\u0448\u0435\u043D\u043D\u044F \u0430\u043A\u0446\u0456\u0457 \u043F\u043E\u0432\u0435\u0440\u0442\u0430\u0454\u0442\u044C\u0441\u044F \u0437\u0432\u0438\u0447\u0430\u0439\u043D\u0430 \u0446\u0456\u043D\u0430."
      ] }) : /* @__PURE__ */ jsxs3("p", { className: "mt-2 font-sans text-[11px] leading-snug text-text-muted", children: [
        "\u0426\u0456\u043D\u0443 \u043D\u0430 ",
        selected.label,
        " \u0437\u0430\u0444\u0456\u043A\u0441\u043E\u0432\u0430\u043D\u043E \u0432 \u043F\u0440\u0430\u0439\u0441\u0456 \u0441\u0430\u0439\u0442\u0443 \u2014 \u0441\u0430\u043C\u0435 \u0446\u044E \u0441\u0443\u043C\u0443 \u0431\u0443\u0434\u0435 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0432 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F."
      ] }) : /* @__PURE__ */ jsx3("p", { className: "mt-2 font-sans text-[11px] leading-snug text-text-muted", children: "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u0440\u043E\u043A, \u0449\u043E\u0431 \u043F\u043E\u0431\u0430\u0447\u0438\u0442\u0438 \u0441\u0443\u043C\u0443 \u0434\u043E \u0441\u043F\u043B\u0430\u0442\u0438." })
    ] })
  ] });
}

// src/features/advertising/BannerImageField.jsx
import { useRef, useState as useState2 } from "react";
import { jsx as jsx4, jsxs as jsxs4 } from "react/jsx-runtime";
var ACCEPTED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
var MAX_BYTES = 8 * 1024 * 1024;
function UploadIcon({ name = "upload", size = 18 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true"
  };
  if (name === "trash") {
    return /* @__PURE__ */ jsxs4("svg", { ...common, children: [
      /* @__PURE__ */ jsx4("path", { d: "M3 6h18" }),
      /* @__PURE__ */ jsx4("path", { d: "M8 6V4h8v2" }),
      /* @__PURE__ */ jsx4("path", { d: "M6 6l1 14h10l1-14" })
    ] });
  }
  if (name === "swap") {
    return /* @__PURE__ */ jsxs4("svg", { ...common, children: [
      /* @__PURE__ */ jsx4("path", { d: "M4 8h13l-3-3" }),
      /* @__PURE__ */ jsx4("path", { d: "M20 16H7l3 3" })
    ] });
  }
  if (name === "image") {
    return /* @__PURE__ */ jsxs4("svg", { ...common, children: [
      /* @__PURE__ */ jsx4("rect", { x: "3", y: "4", width: "18", height: "16", rx: "2" }),
      /* @__PURE__ */ jsx4("circle", { cx: "9", cy: "10", r: "1.6" }),
      /* @__PURE__ */ jsx4("path", { d: "M4 18l5-5 4 4 3-3 4 4" })
    ] });
  }
  return /* @__PURE__ */ jsxs4("svg", { ...common, children: [
    /* @__PURE__ */ jsx4("path", { d: "M12 16V4" }),
    /* @__PURE__ */ jsx4("path", { d: "M7 9l5-5 5 5" }),
    /* @__PURE__ */ jsx4("path", { d: "M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" })
  ] });
}
function BannerImageField({
  id,
  label,
  hint,
  sizeLabel: sizeLabel2 = "",
  aspectClass = "aspect-[6/1]",
  value = "",
  onChange,
  required = false,
  disabled = false,
  error = ""
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState2(false);
  const [localError, setLocalError] = useState2("");
  const [dragging, setDragging] = useState2(false);
  const shownError = error || localError;
  async function take(file) {
    if (!file || disabled || uploading) return;
    setLocalError("");
    const type = String(file.type || "").toLowerCase();
    if (!ACCEPTED.includes(type)) {
      setLocalError("\u0414\u043E\u0434\u0430\u0439\u0442\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F JPG, PNG, WEBP \u0430\u0431\u043E GIF.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setLocalError("\u0424\u0430\u0439\u043B \u0437\u0430\u0432\u0435\u043B\u0438\u043A\u0438\u0439 \u2014 \u043C\u0430\u043A\u0441\u0438\u043C\u0443\u043C 8 \u041C\u0411.");
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadBannerImage(file);
      if (!uploaded?.url) throw new Error("\u0421\u0435\u0440\u0432\u0435\u0440 \u043D\u0435 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0432 \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043D\u0430 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F");
      onChange?.(uploaded.url);
    } catch (err) {
      setLocalError(err?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0437\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }
  function onPick(event) {
    take(event.target.files?.[0]);
  }
  function onDrop(event) {
    event.preventDefault();
    setDragging(false);
    take(event.dataTransfer?.files?.[0]);
  }
  const open = () => {
    if (!disabled && !uploading) inputRef.current?.click();
  };
  return /* @__PURE__ */ jsxs4("div", { children: [
    /* @__PURE__ */ jsxs4("div", { className: "flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1", children: [
      /* @__PURE__ */ jsxs4(
        "label",
        {
          htmlFor: id,
          className: "font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted",
          children: [
            label,
            required ? /* @__PURE__ */ jsx4("span", { className: "text-accent", children: " *" }) : null
          ]
        }
      ),
      sizeLabel2 ? /* @__PURE__ */ jsx4("span", { className: "rounded-full border border-line bg-bg px-2 py-[1px] font-sans text-[10px] font-bold tabular-nums text-text-muted", children: sizeLabel2 }) : null
    ] }),
    value ? /* @__PURE__ */ jsxs4("div", { className: "mt-2", children: [
      /* @__PURE__ */ jsx4(
        "div",
        {
          className: `overflow-hidden rounded-lg border border-line bg-bg ${aspectClass}`,
          children: /* @__PURE__ */ jsx4(
            "img",
            {
              src: value,
              alt: `${label} \u2014 \u043F\u043E\u043F\u0435\u0440\u0435\u0434\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434`,
              className: "h-full w-full object-cover"
            }
          )
        }
      ),
      /* @__PURE__ */ jsxs4("div", { className: "mt-1.5 flex flex-wrap items-center gap-1.5", children: [
        /* @__PURE__ */ jsxs4(
          "button",
          {
            type: "button",
            onClick: open,
            disabled: disabled || uploading,
            className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx4(UploadIcon, { name: "swap", size: 12 }),
              uploading ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E\u2026" : "\u0417\u0430\u043C\u0456\u043D\u0438\u0442\u0438"
            ]
          }
        ),
        /* @__PURE__ */ jsxs4(
          "button",
          {
            type: "button",
            onClick: () => {
              setLocalError("");
              onChange?.("");
            },
            disabled: disabled || uploading,
            className: "inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1 font-sans text-[11px] font-bold text-sold transition-colors hover:border-sold/40 hover:bg-sold/[0.06] disabled:opacity-50",
            children: [
              /* @__PURE__ */ jsx4(UploadIcon, { name: "trash", size: 12 }),
              "\u041F\u0440\u0438\u0431\u0440\u0430\u0442\u0438"
            ]
          }
        ),
        /* @__PURE__ */ jsx4("span", { className: "font-sans text-[10.5px] text-text-muted", children: uploading ? "\u041D\u0430\u0434\u0441\u0438\u043B\u0430\u0454\u043C\u043E \u0444\u0430\u0439\u043B\u2026" : "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u043D\u043E \u043D\u0430 \u0441\u0430\u0439\u0442\u0456" })
      ] })
    ] }) : /* @__PURE__ */ jsxs4(
      "button",
      {
        type: "button",
        onClick: open,
        onDragOver: (event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        },
        onDragLeave: (event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setDragging(false);
        },
        onDrop,
        disabled: disabled || uploading,
        className: `mt-2 flex w-full flex-col items-center justify-center gap-1 rounded-lg border-[1.5px] border-dashed px-3 py-4 text-center transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${dragging ? "border-primary bg-primary/[0.06]" : "border-line bg-bg/60 hover:border-primary/55 hover:bg-primary/[0.03]"}`,
        children: [
          /* @__PURE__ */ jsx4("span", { className: "grid h-9 w-9 place-items-center rounded-lg border border-line bg-surface text-primary shadow-sm", children: uploading ? /* @__PURE__ */ jsx4("span", { className: "h-4 w-4 animate-spin rounded-full border-2 border-line border-t-primary" }) : /* @__PURE__ */ jsx4(UploadIcon, { name: "image", size: 18 }) }),
          /* @__PURE__ */ jsx4("span", { className: "mt-1 font-sans text-[12px] font-bold text-text", children: uploading ? "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F\u2026" : "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F" }),
          /* @__PURE__ */ jsx4("span", { className: "font-sans text-[10.5px] leading-snug text-text-muted", children: "JPG, PNG, WEBP \u0430\u0431\u043E GIF \xB7 \u0434\u043E 8 \u041C\u0411 \xB7 \u043F\u0435\u0440\u0435\u0442\u044F\u0433\u043D\u0456\u0442\u044C \u0444\u0430\u0439\u043B \u0441\u044E\u0434\u0438" })
        ]
      }
    ),
    /* @__PURE__ */ jsx4(
      "input",
      {
        ref: inputRef,
        id,
        type: "file",
        accept: "image/jpeg,image/png,image/webp,image/gif",
        onChange: onPick,
        disabled: disabled || uploading,
        className: "sr-only"
      }
    ),
    shownError ? /* @__PURE__ */ jsx4("p", { role: "alert", className: "mt-1.5 font-sans text-[11px] font-medium text-accent", children: shownError }) : hint ? /* @__PURE__ */ jsx4("p", { className: "mt-1.5 font-sans text-[11px] leading-snug text-text-muted", children: hint }) : null
  ] });
}

// src/features/advertising/BannerOrderForm.jsx
import { Fragment as Fragment2, jsx as jsx5, jsxs as jsxs5 } from "react/jsx-runtime";
var inputBase = "w-full rounded-lg border bg-bg/60 px-3 py-2 font-sans text-[14px] text-text outline-none transition-colors placeholder:text-text-muted/60 hover:border-primary/30 focus:bg-surface focus:ring-2 focus:ring-primary/15";
var inputTone = (hasError) => hasError ? "border-accent/60 focus:border-accent focus:ring-accent/15" : "border-line focus:border-primary";
function Section({ index, title, hint, children }) {
  return /* @__PURE__ */ jsxs5("section", { className: "rounded-xl border border-line bg-surface p-3.5 card-lit sm:p-4", children: [
    /* @__PURE__ */ jsxs5("div", { className: "flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-primary/25 pb-2.5", children: [
      /* @__PURE__ */ jsx5("span", { className: "font-sans text-[11px] font-bold tabular-nums tracking-[0.22em] text-primary", children: index }),
      /* @__PURE__ */ jsxs5("div", { className: "min-w-0 flex-1", children: [
        /* @__PURE__ */ jsx5("h2", { className: "font-serif text-[13px] font-extrabold uppercase tracking-[0.09em] text-text sm:text-sm", children: title }),
        hint ? /* @__PURE__ */ jsx5("p", { className: "mt-0.5 font-sans text-[11px] leading-snug text-text-muted", children: hint }) : null
      ] })
    ] }),
    /* @__PURE__ */ jsx5("div", { className: "mt-3", children })
  ] });
}
function Field({ id, label, hint, error, required, children }) {
  return /* @__PURE__ */ jsxs5("div", { children: [
    /* @__PURE__ */ jsxs5(
      "label",
      {
        htmlFor: id,
        className: "mb-1 flex items-baseline gap-1 font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted",
        children: [
          label,
          required ? /* @__PURE__ */ jsx5("span", { className: "text-accent", children: "*" }) : null
        ]
      }
    ),
    children,
    error ? /* @__PURE__ */ jsx5("p", { role: "alert", className: "mt-1 font-sans text-[11px] font-medium text-accent", children: error }) : hint ? /* @__PURE__ */ jsx5("p", { className: "mt-1 font-sans text-[11px] leading-snug text-text-muted", children: hint }) : null
  ] });
}
function validate(form) {
  const contacts = validateBuyerContacts(form);
  const errors = { ...contacts.errors };
  if (!form.desktopImageUrl) {
    errors.desktopImageUrl = "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0442\u0435 \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430 \u2014 1200 \xD7 200 px.";
  }
  const link = String(form.targetUrl || "").trim();
  if (!link) errors.targetUrl = "\u0412\u043A\u0430\u0436\u0456\u0442\u044C \u043F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F, \u043D\u0430 \u044F\u043A\u0435 \u0432\u0435\u0434\u0435 \u0431\u0430\u043D\u043D\u0435\u0440.";
  else if (!/^(https?:\/\/|\/(?!\/))/i.test(link)) {
    errors.targetUrl = "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043C\u0430\u0454 \u043F\u043E\u0447\u0438\u043D\u0430\u0442\u0438\u0441\u044F \u0437 https:// \u0430\u0431\u043E \u0437 / \u0434\u043B\u044F \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0441\u0430\u0439\u0442\u0443.";
  }
  if (!Number(form.termDays)) errors.termDays = "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u0440\u043E\u043A \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F.";
  return errors;
}
function Row({ label, value, strong = false, tone = "" }) {
  return /* @__PURE__ */ jsxs5("div", { className: "flex items-baseline justify-between gap-2 border-b border-line/70 py-1 last:border-b-0", children: [
    /* @__PURE__ */ jsx5("dt", { className: "font-sans text-[10.5px] leading-tight text-text-muted", children: label }),
    /* @__PURE__ */ jsx5(
      "dd",
      {
        className: `text-right font-sans text-[11px] font-bold leading-tight tabular-nums ${strong ? "text-text" : tone || "text-text-muted"}`,
        children: value
      }
    )
  ] });
}
function BannerOrderForm({
  terms = [],
  loading = false,
  error = "",
  onRetry,
  user = null,
  initialTermDays = 0,
  onCreated
}) {
  const [form, setForm] = useState3(() => ({
    // З акаунта, якщо він уже відомий: покупцеві лишається перевірити, а не
    // вписувати все заново. Телефон одразу приводиться до девʼяти цифр —
    // «+380» стоїть у рамці поля, а не в значенні.
    customerName: user?.name || "",
    phone: phoneFromInput(user?.phone || user?.login || ""),
    email: user?.email || "",
    targetUrl: "",
    desktopImageUrl: "",
    mobileImageUrl: "",
    termDays: Number(initialTermDays) || 0
  }));
  const [errors, setErrors] = useState3({});
  const [submitError, setSubmitError] = useState3("");
  const [submitting, setSubmitting] = useState3(false);
  const alertRef = useRef2(null);
  const requestIdRef = useRef2(
    `banner-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
  useEffect2(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      customerName: prev.customerName || user.name || "",
      phone: prev.phone || phoneFromInput(user.phone || user.login || ""),
      email: prev.email || user.email || ""
    }));
  }, [user]);
  const selectedDays = useMemo2(() => {
    const rows = Array.isArray(terms) ? terms : [];
    if (rows.some((term) => term.days === Number(form.termDays))) return Number(form.termDays);
    return rows.length ? rows[0].days : 0;
  }, [terms, form.termDays]);
  const selected = useMemo2(
    () => (Array.isArray(terms) ? terms : []).find((term) => term.days === selectedDays) || null,
    [terms, selectedDays]
  );
  const setField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setSubmitError("");
  };
  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    const found = validate({ ...form, termDays: selectedDays });
    setErrors(found);
    if (Object.keys(found).length) {
      setSubmitError("\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0442\u0435 \u043F\u043E\u0437\u043D\u0430\u0447\u0435\u043D\u0456 \u043F\u043E\u043B\u044F \u2014 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0449\u0435 \u043D\u0435 \u0441\u0442\u0432\u043E\u0440\u0435\u043D\u043E.");
      if (alertRef.current?.scrollIntoView) {
        alertRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      return;
    }
    setSubmitting(true);
    setSubmitError("");
    try {
      const contacts = validateBuyerContacts(form).value;
      const created = await createBannerOrder({
        customerName: contacts.customerName,
        phone: contacts.phone,
        email: contacts.email,
        desktopImageUrl: form.desktopImageUrl,
        mobileImageUrl: form.mobileImageUrl,
        targetUrl: form.targetUrl.trim(),
        termDays: Number(selectedDays),
        requestId: requestIdRef.current
      });
      const order = created?.order || null;
      if (!order?.orderNumber) throw new Error("\u0421\u0435\u0440\u0432\u0435\u0440 \u043D\u0435 \u043F\u043E\u0432\u0435\u0440\u043D\u0443\u0432 \u043D\u043E\u043C\u0435\u0440 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F");
      onCreated?.({ order, token: created?.accessToken || "", reused: Boolean(created?.reused) });
    } catch (err) {
      setSubmitError(err?.message || "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0441\u0442\u0432\u043E\u0440\u0438\u0442\u0438 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u2014 \u0441\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437.");
      if (alertRef.current?.scrollIntoView) {
        alertRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } finally {
      setSubmitting(false);
    }
  }
  const total = selected ? selected.price : 0;
  const saving = selected ? selected.saving : 0;
  const base = selected ? selected.basePrice : 0;
  return /* @__PURE__ */ jsx5("form", { onSubmit: submit, noValidate: true, className: "mt-4", children: /* @__PURE__ */ jsxs5("div", { className: "grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start", children: [
    /* @__PURE__ */ jsxs5("div", { className: "space-y-3.5", children: [
      /* @__PURE__ */ jsxs5(
        Section,
        {
          index: "01",
          title: "\u0421\u0442\u0440\u043E\u043A \u0456 \u0446\u0456\u043D\u0430",
          hint: "\u0421\u0442\u0440\u043E\u043A\u0438 \u0439 \u0446\u0456\u043D\u0438 \u2014 \u0442\u0456, \u0449\u043E \u0441\u0442\u043E\u044F\u0442\u044C \u0443 \u043F\u0440\u0430\u0439\u0441\u0456 \u0441\u0430\u0439\u0442\u0443. \u0410\u043A\u0446\u0456\u044F, \u044F\u043A\u0449\u043E \u0432\u043E\u043D\u0430 \u0454, \u0432\u0440\u0430\u0445\u043E\u0432\u0430\u043D\u0430 \u0432 \u043A\u043E\u0436\u043D\u0456\u0439 \u0441\u0443\u043C\u0456.",
          children: [
            /* @__PURE__ */ jsx5(
              BannerTermPicker,
              {
                terms,
                value: selectedDays,
                onChange: (days) => setField("termDays", days),
                loading,
                error,
                onRetry,
                disabled: submitting
              }
            ),
            errors.termDays ? /* @__PURE__ */ jsx5("p", { role: "alert", className: "mt-1.5 font-sans text-[11px] font-medium text-accent", children: errors.termDays }) : null
          ]
        }
      ),
      /* @__PURE__ */ jsx5(
        Section,
        {
          index: "02",
          title: "\u0417\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0431\u0430\u043D\u0435\u0440\u0430",
          hint: "\u0414\u0432\u0456 \u0444\u043E\u0440\u043C\u0438 \u043E\u0434\u043D\u043E\u0433\u043E \u0431\u0430\u043D\u0435\u0440\u0430: \u0448\u0438\u0440\u043E\u043A\u0430 \u0441\u043C\u0443\u0433\u0430 \u0434\u043B\u044F \u043A\u043E\u043C\u043F\u02BC\u044E\u0442\u0435\u0440\u0430 \u0439 \u043E\u043A\u0440\u0435\u043C\u0438\u0439 \u0431\u043B\u043E\u043A \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430. \u0411\u0435\u0437 \u0442\u0435\u043A\u0441\u0442\u0443 \u0434\u0440\u0456\u0431\u043D\u0438\u043C \u0448\u0440\u0438\u0444\u0442\u043E\u043C \u2014 \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456 \u0432\u0456\u043D \u043D\u0435 \u0447\u0438\u0442\u0430\u0454\u0442\u044C\u0441\u044F.",
          children: /* @__PURE__ */ jsxs5("div", { className: "space-y-3.5", children: [
            /* @__PURE__ */ jsx5(
              BannerImageField,
              {
                id: "banner-desktop",
                label: "\u0414\u043B\u044F \u043A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440\u0430",
                sizeLabel: "1200 \xD7 200 px",
                aspectClass: "aspect-[6/1]",
                value: form.desktopImageUrl,
                onChange: (url) => setField("desktopImageUrl", url),
                required: true,
                disabled: submitting,
                error: errors.desktopImageUrl,
                hint: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u043D\u0430 \u0435\u043A\u0440\u0430\u043D\u0430\u0445 \u0432\u0456\u0434 640 px \u2014 \u0448\u0438\u0440\u043E\u043A\u0430 \u0441\u043C\u0443\u0433\u0430 \u043F\u0456\u0434 \u043E\u043F\u0438\u0441\u043E\u043C \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F."
              }
            ),
            /* @__PURE__ */ jsx5(
              BannerImageField,
              {
                id: "banner-mobile",
                label: "\u0414\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430",
                sizeLabel: "600 \xD7 300 px",
                aspectClass: "aspect-[2/1]",
                value: form.mobileImageUrl,
                onChange: (url) => setField("mobileImageUrl", url),
                disabled: submitting,
                hint: "\u041D\u0435 \u043E\u0431\u043E\u0432\u02BC\u044F\u0437\u043A\u043E\u0432\u043E. \u0411\u0435\u0437 \u0446\u044C\u043E\u0433\u043E \u0444\u0430\u0439\u043B\u0443 \u043D\u0430 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0456 \u043F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u043A\u043E\u043C\u043F\u02BC\u044E\u0442\u0435\u0440\u0430."
              }
            )
          ] })
        }
      ),
      /* @__PURE__ */ jsx5(
        Section,
        {
          index: "03",
          title: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F \u043F\u0435\u0440\u0435\u0445\u043E\u0434\u0443",
          hint: "\u041A\u0443\u0434\u0438 \u043F\u043E\u0442\u0440\u0430\u043F\u043B\u044F\u0454 \u0432\u0456\u0434\u0432\u0456\u0434\u0443\u0432\u0430\u0447, \u043D\u0430\u0442\u0438\u0441\u043D\u0443\u0432\u0448\u0438 \u0431\u0430\u043D\u043D\u0435\u0440: \u0432\u0430\u0448\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0430 \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u0430\u0431\u043E \u0437\u043E\u0432\u043D\u0456\u0448\u043D\u044F \u0430\u0434\u0440\u0435\u0441\u0430.",
          children: /* @__PURE__ */ jsx5(
            Field,
            {
              id: "banner-target",
              label: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F",
              required: true,
              error: errors.targetUrl,
              hint: "\u041D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434: https://your-shop.com.ua/promo \u0430\u0431\u043E /catalog/electronics",
              children: /* @__PURE__ */ jsx5(
                "input",
                {
                  id: "banner-target",
                  type: "text",
                  inputMode: "url",
                  autoComplete: "url",
                  placeholder: "https://",
                  value: form.targetUrl,
                  onChange: (event) => setField("targetUrl", event.target.value),
                  "aria-invalid": errors.targetUrl ? "true" : void 0,
                  className: `${inputBase} ${inputTone(Boolean(errors.targetUrl))}`
                }
              )
            }
          )
        }
      ),
      /* @__PURE__ */ jsxs5(
        Section,
        {
          index: "04",
          title: "\u041A\u043E\u043D\u0442\u0430\u043A\u0442\u0438 \u0437\u0430\u043C\u043E\u0432\u043D\u0438\u043A\u0430",
          hint: user ? "\u0414\u0430\u043D\u0456 \u0432\u0437\u044F\u0442\u0456 \u0437 \u0432\u0430\u0448\u043E\u0433\u043E \u0430\u043A\u0430\u0443\u043D\u0442\u0430 \u2014 \u0457\u0445 \u043C\u043E\u0436\u043D\u0430 \u0437\u043C\u0456\u043D\u0438\u0442\u0438. \u041D\u0430 \u043F\u043E\u0448\u0442\u0443 \u043F\u0440\u0438\u0439\u0434\u0435 \u043D\u043E\u043C\u0435\u0440 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F." : "\u0420\u0435\u0454\u0441\u0442\u0440\u0430\u0446\u0456\u044F \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0430. \u041D\u0430 \u043F\u043E\u0448\u0442\u0443 \u043F\u0440\u0438\u0439\u0434\u0435 \u043D\u043E\u043C\u0435\u0440 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F, \u0437\u0430 \u043D\u0438\u043C \u0456 \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u043E\u043C \u0432\u0438 \u0437\u0430\u0432\u0436\u0434\u0438 \u0432\u0456\u0434\u043A\u0440\u0438\u0454\u0442\u0435 \u0439\u043E\u0433\u043E \u0441\u0442\u0430\u043D.",
          children: [
            /* @__PURE__ */ jsxs5("div", { className: "grid gap-3 sm:grid-cols-2", children: [
              /* @__PURE__ */ jsx5(
                Field,
                {
                  id: "banner-name",
                  label: "\u0406\u043C\u2019\u044F \u0442\u0430 \u043F\u0440\u0456\u0437\u0432\u0438\u0449\u0435",
                  required: true,
                  error: errors.customerName,
                  hint: "\u042F\u043A\u0449\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u044F\u0454\u0442\u0435 \u0432\u0456\u0434 \u0431\u0456\u0437\u043D\u0435\u0441\u0443 \u2014 \u0432\u043A\u0430\u0436\u0456\u0442\u044C \u043D\u0430\u0437\u0432\u0443 \u043A\u043E\u043C\u043F\u0430\u043D\u0456\u0457.",
                  children: /* @__PURE__ */ jsx5(
                    "input",
                    {
                      id: "banner-name",
                      type: "text",
                      autoComplete: "name",
                      placeholder: "\u041E\u043B\u0435\u043D\u0430 \u041A\u043E\u0432\u0430\u043B\u0435\u043D\u043A\u043E \u0430\u0431\u043E \xAB\u041F\u0430\u043B\u0435\u0442\u0438 \u041F\u043B\u044E\u0441\xBB",
                      value: form.customerName,
                      onChange: (event) => setField("customerName", event.target.value),
                      "aria-invalid": errors.customerName ? "true" : void 0,
                      className: `${inputBase} ${inputTone(Boolean(errors.customerName))}`
                    }
                  )
                }
              ),
              /* @__PURE__ */ jsx5(Field, { id: "banner-phone", label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D", required: true, error: errors.phone, children: /* @__PURE__ */ jsx5(
                PhoneField,
                {
                  id: "banner-phone",
                  value: form.phone,
                  onChange: (next) => setField("phone", next),
                  error: errors.phone,
                  disabled: submitting,
                  required: true,
                  label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D",
                  hint: "\u0414\u0435\u0432\u2019\u044F\u0442\u044C \u0446\u0438\u0444\u0440 \u043F\u0456\u0441\u043B\u044F +380 \u2014 \u043D\u0430\u043F\u0440\u0438\u043A\u043B\u0430\u0434, 67 123 45 67."
                }
              ) }),
              /* @__PURE__ */ jsx5(
                Field,
                {
                  id: "banner-email",
                  label: "\u0415\u043B\u0435\u043A\u0442\u0440\u043E\u043D\u043D\u0430 \u043F\u043E\u0448\u0442\u0430",
                  required: true,
                  error: errors.email,
                  hint: "\u0421\u044E\u0434\u0438 \u043F\u0440\u0438\u0439\u0434\u0435 \u043D\u043E\u043C\u0435\u0440 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0439 \u0440\u0430\u0445\u0443\u043D\u043E\u043A.",
                  children: /* @__PURE__ */ jsx5(
                    "input",
                    {
                      id: "banner-email",
                      type: "email",
                      inputMode: "email",
                      autoComplete: "email",
                      placeholder: "name@example.com",
                      value: form.email,
                      onChange: (event) => setField("email", event.target.value),
                      "aria-invalid": errors.email ? "true" : void 0,
                      className: `${inputBase} ${inputTone(Boolean(errors.email))}`
                    }
                  )
                }
              )
            ] }),
            /* @__PURE__ */ jsx5("p", { className: "mt-2.5 border-t border-line pt-2 font-sans text-[10.5px] leading-snug text-text-muted", children: "\u0426\u0456 \u0442\u0440\u0438 \u043A\u043E\u043D\u0442\u0430\u043A\u0442\u0438 \u0431\u0430\u0447\u0438\u0442\u044C \u0432\u043B\u0430\u0441\u043D\u0438\u043A \u0443 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u0456 \u0442\u0430 \u0432 \u0441\u043F\u043E\u0432\u0456\u0449\u0435\u043D\u043D\u0456 \u2014 \u0442\u043E\u043C\u0443 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u043F\u043B\u0430\u0442\u0438 \u0457\u0445 \u043D\u0435 \u043F\u0438\u0442\u0430\u044E\u0442\u044C \u0443\u0434\u0440\u0443\u0433\u0435." })
          ]
        }
      )
    ] }),
    /* @__PURE__ */ jsx5("aside", { className: "lg:sticky lg:top-24", children: /* @__PURE__ */ jsxs5("div", { className: "rounded-xl border border-line bg-surface p-3.5 card-lit sm:p-4", children: [
      /* @__PURE__ */ jsxs5("div", { className: "flex items-baseline justify-between gap-2 border-b border-primary/25 pb-2", children: [
        /* @__PURE__ */ jsx5("h2", { className: "font-serif text-[13px] font-extrabold uppercase tracking-[0.09em] text-text", children: "\u0412\u0430\u0448\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F" }),
        /* @__PURE__ */ jsx5("span", { className: "font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-primary", children: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440" })
      ] }),
      /* @__PURE__ */ jsxs5("dl", { className: "mt-2", children: [
        /* @__PURE__ */ jsx5(Row, { label: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430", value: "\u0422\u043E\u0432-\u0431\u0430\u043D\u043D\u0435\u0440", strong: true }),
        /* @__PURE__ */ jsx5(Row, { label: "\u0421\u0442\u0440\u043E\u043A", value: selected ? selected.label : "\u043D\u0435 \u043E\u0431\u0440\u0430\u043D\u043E" }),
        /* @__PURE__ */ jsx5(Row, { label: "\u041F\u043E\u043A\u0430\u0437", value: "\u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u044C" }),
        /* @__PURE__ */ jsx5(
          Row,
          {
            label: "\u0412\u0435\u0440\u0441\u0456\u0457",
            value: `${form.desktopImageUrl ? "\u041F\u041A \u2713" : "\u041F\u041A \u2014"} \xB7 ${form.mobileImageUrl ? "\u0442\u0435\u043B. \u2713" : "\u0442\u0435\u043B. \u2014"}`
          }
        ),
        /* @__PURE__ */ jsx5(
          Row,
          {
            label: "\u0417\u0430\u043C\u043E\u0432\u043D\u0438\u043A",
            value: form.customerName.trim() || "\u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u043E",
            strong: Boolean(form.customerName.trim())
          }
        ),
        /* @__PURE__ */ jsx5(
          Row,
          {
            label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D",
            value: phoneComplete(form.phone) ? phoneText(form.phone) : "\u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u043E",
            strong: phoneComplete(form.phone)
          }
        )
      ] }),
      /* @__PURE__ */ jsx5("div", { className: "mt-2.5 rounded-lg border border-line bg-bg/70 px-2.5 py-2", children: loading ? /* @__PURE__ */ jsx5("p", { className: "font-sans text-[11.5px] leading-snug text-text-muted", children: "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E \u0446\u0456\u043D\u0438 \u0437 \u043F\u0440\u0430\u0439\u0441\u0430 \u0441\u0430\u0439\u0442\u0443\u2026" }) : selected ? /* @__PURE__ */ jsxs5(Fragment2, { children: [
        /* @__PURE__ */ jsx5(
          PromoPrice,
          {
            basePrice: base,
            price: total,
            saving,
            size: "md",
            tone: "price"
          }
        ),
        /* @__PURE__ */ jsx5(
          PromoNote,
          {
            title: selected.promotionTitle,
            endsLabel: selected.endsLabel,
            saving,
            className: "mt-1"
          }
        ),
        /* @__PURE__ */ jsxs5("div", { className: "mt-2 flex items-baseline justify-between gap-2 border-t border-line pt-1.5", children: [
          /* @__PURE__ */ jsx5("span", { className: "font-sans text-[10.5px] font-bold uppercase tracking-[0.1em] text-text-muted", children: "\u0414\u043E \u0441\u043F\u043B\u0430\u0442\u0438" }),
          /* @__PURE__ */ jsx5("span", { className: "font-sans text-[17px] font-extrabold tabular-nums text-price", children: moneyLabel(total) })
        ] }),
        saving > 0 && /* @__PURE__ */ jsxs5("p", { className: "mt-1 font-sans text-[10.5px] leading-snug text-buy", children: [
          "\u0415\u043A\u043E\u043D\u043E\u043C\u0456\u044F ",
          moneyLabel(saving),
          " \u0437\u0430 \u0430\u043A\u0446\u0456\u0454\u044E"
        ] })
      ] }) : /* @__PURE__ */ jsx5("p", { className: "font-sans text-[11.5px] leading-snug text-text-muted", children: "\u041E\u0431\u0435\u0440\u0456\u0442\u044C \u0441\u0442\u0440\u043E\u043A \u0440\u043E\u0437\u043C\u0456\u0449\u0435\u043D\u043D\u044F \u2014 \u0456 \u0442\u0443\u0442 \u0437\u02BC\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u0441\u0443\u043C\u0430 \u0434\u043E \u0441\u043F\u043B\u0430\u0442\u0438." }) }),
      submitError ? /* @__PURE__ */ jsx5(
        "div",
        {
          ref: alertRef,
          role: "alert",
          className: "mt-2.5 rounded-lg border border-sold/30 bg-sold/[0.06] px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold",
          children: submitError
        }
      ) : null,
      /* @__PURE__ */ jsx5(
        "button",
        {
          type: "submit",
          disabled: submitting || loading,
          "aria-busy": submitting || void 0,
          className: "mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-buy px-3 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60",
          children: submitting ? /* @__PURE__ */ jsxs5(Fragment2, { children: [
            /* @__PURE__ */ jsx5(
              "span",
              {
                "aria-hidden": "true",
                className: "h-3 w-3 animate-spin rounded-full border-2 border-white/60 border-t-white"
              }
            ),
            "\u0421\u0442\u0432\u043E\u0440\u044E\u0454\u043C\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u2026"
          ] }) : /* @__PURE__ */ jsxs5(Fragment2, { children: [
            "\u041E\u0444\u043E\u0440\u043C\u0438\u0442\u0438 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
            /* @__PURE__ */ jsxs5(
              "svg",
              {
                width: "12",
                height: "12",
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                strokeWidth: "2.8",
                strokeLinecap: "round",
                strokeLinejoin: "round",
                "aria-hidden": "true",
                children: [
                  /* @__PURE__ */ jsx5("path", { d: "M5 12h14" }),
                  /* @__PURE__ */ jsx5("path", { d: "M13 6l6 6-6 6" })
                ]
              }
            )
          ] })
        }
      ),
      /* @__PURE__ */ jsx5("p", { className: "mt-2 font-sans text-[10.5px] leading-snug text-text-muted", children: "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u043E\u0434\u0440\u0430\u0437\u0443 \u043E\u0442\u0440\u0438\u043C\u0430\u0454 \u043D\u043E\u043C\u0435\u0440 \u0456 \u0440\u0430\u0445\u0443\u043D\u043E\u043A. \u0411\u0430\u043D\u0435\u0440 \u0437\u02BC\u044F\u0432\u0438\u0442\u044C\u0441\u044F \u043D\u0430 \u0441\u0430\u0439\u0442\u0456 \u043F\u0456\u0441\u043B\u044F \u043F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0436\u0435\u043D\u043D\u044F \u043E\u043F\u043B\u0430\u0442\u0438 \u2014 \u0456 \u0437\u043D\u0438\u043A\u043D\u0435 \u0441\u0430\u043C, \u043A\u043E\u043B\u0438 \u0441\u0442\u0440\u043E\u043A \u0437\u0430\u043A\u0456\u043D\u0447\u0438\u0442\u044C\u0441\u044F." }),
      /* @__PURE__ */ jsxs5("p", { className: "mt-2 border-t border-line pt-2 font-sans text-[10.5px] leading-snug text-text-muted", children: [
        "\u0423\u0436\u0435 \u043C\u0430\u043B\u0438 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F?",
        " ",
        /* @__PURE__ */ jsx5(
          Link,
          {
            to: "/advertising/order-status",
            className: "font-bold text-primary underline decoration-primary/30 underline-offset-2 transition-colors hover:text-primary/80",
            children: "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u0441\u0442\u0430\u043D \u0437\u0430 \u043D\u043E\u043C\u0435\u0440\u043E\u043C"
          }
        )
      ] })
    ] }) })
  ] }) });
}

// src/features/admin/AdOrderDetailDialog.jsx
import { useCallback as useCallback2, useEffect as useEffect3, useMemo as useMemo3, useState as useState4 } from "react";

// src/lib/cn.js
function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

// src/components/ui/StatusChip.jsx
import { jsx as jsx6, jsxs as jsxs6 } from "react/jsx-runtime";
var TONES2 = {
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
  return TONES2[key] ? key : "neutral";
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
        TONES2[key],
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

// src/lib/bannerSchedule.js
var BANNER_STATUS = {
  DRAFT: "draft",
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
  PUBLISHED: "published",
  PAUSED: "paused",
  UNPUBLISHED: "unpublished"
};
var OFF_INTENTS = /* @__PURE__ */ new Set([
  BANNER_INTENT.DRAFT,
  BANNER_INTENT.PAUSED,
  BANNER_INTENT.UNPUBLISHED
]);
var INTENT_BY_STORED_STATUS = {
  draft: BANNER_INTENT.DRAFT,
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
var DAY_MS3 = 24 * 60 * 60 * 1e3;
var PAGE_TYPE_IDS = new Set(PAGE_TYPES.map((type) => type.id));

// src/lib/adBanners.js
var DAY = 24 * 60 * 60 * 1e3;
var STOREFRONT_STATUS = {
  [BANNER_STATUS.ACTIVE]: "active",
  [BANNER_STATUS.SCHEDULED]: "scheduled",
  [BANNER_STATUS.EXPIRED]: "expired"
};

// src/lib/productBanner.js
var PRODUCT_BANNER_SIZES = {
  desktop: { width: 1200, height: 200 },
  mobile: { width: 600, height: 300 }
};
var PRODUCT_BANNER_STATUS_LABELS = {
  active: "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F",
  scheduled: "\u0417\u0430\u043F\u043B\u0430\u043D\u043E\u0432\u0430\u043D\u043E",
  disabled: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E",
  expired: "\u0422\u0435\u0440\u043C\u0456\u043D \u043C\u0438\u043D\u0443\u0432"
};
var DAY2 = 24 * 60 * 60 * 1e3;

// src/features/admin/ProductBannerPreview.jsx
import { jsx as jsx7, jsxs as jsxs7 } from "react/jsx-runtime";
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
  return /* @__PURE__ */ jsxs7("figure", { className: "min-w-0", children: [
    /* @__PURE__ */ jsxs7("figcaption", { className: "mb-1.5 flex items-baseline justify-between gap-2", children: [
      /* @__PURE__ */ jsx7("span", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: title }),
      /* @__PURE__ */ jsx7("span", { className: "shrink-0 text-[10px] font-semibold tabular-nums text-text-muted", children: sizeLabel(shape) })
    ] }),
    /* @__PURE__ */ jsx7(
      "div",
      {
        className: "overflow-hidden rounded-lg border border-primary/25 bg-bg",
        style: { aspectRatio: `${width} / ${height}` },
        children: url ? (
          // `object-contain`, exactly like the place itself
          // (src/components/ads/ProductBannerSlot.jsx): a creative whose
          // proportion is not the frame's is fitted INSIDE it with air around,
          // never trimmed. The preview would be lying if it cropped what the
          // page shows whole.
          /* @__PURE__ */ jsx7(
            "img",
            {
              src: url,
              alt: "",
              width,
              height,
              loading: "lazy",
              className: "h-full w-full object-contain"
            }
          )
        ) : /* @__PURE__ */ jsxs7("div", { className: "flex h-full w-full flex-col items-center justify-center gap-1 border border-dashed border-primary/30 bg-primary/[0.04] px-3 text-center", children: [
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
  return /* @__PURE__ */ jsxs7("section", { className: "rounded-2xl border border-line bg-surface", children: [
    /* @__PURE__ */ jsxs7("div", { className: "flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3", children: [
      /* @__PURE__ */ jsxs7("div", { className: "min-w-0", children: [
        /* @__PURE__ */ jsx7("h3", { className: "font-serif text-sm font-bold text-text", children: "\u041F\u043E\u043F\u0435\u0440\u0435\u0434\u043D\u0456\u0439 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434" }),
        /* @__PURE__ */ jsx7("p", { className: "mt-0.5 text-[11px] leading-snug text-text-muted", children: "\u0422\u0430\u043A \u0431\u0430\u043D\u0435\u0440 \u0441\u0442\u043E\u044F\u0442\u0438\u043C\u0435 \u043D\u0430 \u0441\u0442\u043E\u0440\u0456\u043D\u0446\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u2014 \u043F\u0435\u0440\u0435\u0434 \u0431\u043B\u043E\u043A\u043E\u043C \xAB\u0406\u043D\u0448\u0456 \u043E\u0433\u043E\u043B\u043E\u0448\u0435\u043D\u043D\u044F \u043F\u0440\u043E\u0434\u0430\u0432\u0446\u044F\xBB." })
      ] }),
      label ? /* @__PURE__ */ jsx7(StatusChip, { tone, size: "xs", className: "shrink-0", children: label }) : null
    ] }),
    /* @__PURE__ */ jsxs7("div", { className: "space-y-4 p-4", children: [
      /* @__PURE__ */ jsx7(PreviewShape, { title: "\u041A\u043E\u043C\u043F\u2019\u044E\u0442\u0435\u0440", shape: "desktop", url: desktop }),
      /* @__PURE__ */ jsx7(
        PreviewShape,
        {
          title: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D",
          shape: "mobile",
          url: mobile || desktop,
          fallbackNote: mobile ? "" : desktop ? "\u041E\u043A\u0440\u0435\u043C\u043E\u0433\u043E \u0437\u043E\u0431\u0440\u0430\u0436\u0435\u043D\u043D\u044F \u0434\u043B\u044F \u0442\u0435\u043B\u0435\u0444\u043E\u043D\u0430 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0448\u0438\u0440\u043E\u043A\u0435 \u0432\u043F\u0438\u0441\u0443\u0454\u0442\u044C\u0441\u044F \u0446\u0456\u043B\u043A\u043E\u043C, \u0456\u0437 \u043F\u043E\u043B\u044F\u043C\u0438 \u0437\u0432\u0435\u0440\u0445\u0443 \u0439 \u0437\u043D\u0438\u0437\u0443. \u041D\u0456\u0447\u043E\u0433\u043E \u043D\u0435 \u043E\u0431\u0440\u0456\u0437\u0430\u0454\u0442\u044C\u0441\u044F." : ""
        }
      ),
      /* @__PURE__ */ jsxs7("div", { className: "rounded-lg border border-line bg-bg px-3 py-2", children: [
        /* @__PURE__ */ jsx7("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041F\u043E\u0441\u0438\u043B\u0430\u043D\u043D\u044F" }),
        /* @__PURE__ */ jsx7("p", { className: "mt-0.5 break-all text-[11px] font-semibold text-text", children: record.linkUrl || "\u2014 \u0449\u0435 \u043D\u0435 \u0432\u043A\u0430\u0437\u0430\u043D\u043E" })
      ] }),
      status === "active" && Number.isFinite(Number(daysLeft)) && daysLeft > 0 ? /* @__PURE__ */ jsxs7("p", { className: "text-[11px] leading-snug text-text-muted", children: [
        "\u041F\u043E\u043A\u0430\u0437\u0443\u0454\u0442\u044C\u0441\u044F \u0434\u043E ",
        endsAtLabel || "\u043A\u0456\u043D\u0446\u044F \u0441\u0442\u0440\u043E\u043A\u0443",
        " \u2014 \u043B\u0438\u0448\u0438\u043B\u043E\u0441\u044C ",
        daysLeft,
        " \u0434\u043D."
      ] }) : null
    ] })
  ] });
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
function plural(count, one, few, many) {
  const n = Math.abs(Number(count) || 0);
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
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

// src/features/admin/AdOrderDetailDialog.jsx
import { Fragment as Fragment3, jsx as jsx8, jsxs as jsxs8 } from "react/jsx-runtime";
function friendlyError(err) {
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
var CARD = "rounded-xl border border-line bg-surface";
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
  return /* @__PURE__ */ jsxs8("div", { className: "flex items-baseline justify-between gap-3 border-b border-line/70 px-2.5 py-1.5 last:border-b-0", children: [
    /* @__PURE__ */ jsx8("dt", { className: "shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: label }),
    /* @__PURE__ */ jsx8("dd", { className: "min-w-0 break-words text-right text-[12px] font-semibold leading-snug text-text", children })
  ] });
}
function ReceiptSheet({ order, onClose, onAskConfirm }) {
  const [url, setUrl] = useState4("");
  const [error, setError] = useState4("");
  const number = order?.orderNumber || "";
  const receipt = order?.receipt || null;
  const isImage = receipt?.isImage ?? /^image\//i.test(receipt?.mimeType || "");
  useEffect3(() => {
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
  useEffect3(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const name = receipt?.originalName || "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F";
  return /* @__PURE__ */ jsxs8(
    "div",
    {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number}`,
      className: "fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-dark/75 p-3 backdrop-blur-sm sm:items-center sm:p-6",
      children: [
        /* @__PURE__ */ jsx8(
          "button",
          {
            type: "button",
            "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043F\u0435\u0440\u0435\u0433\u043B\u044F\u0434 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u0457",
            onClick: onClose,
            className: "absolute inset-0 cursor-default"
          }
        ),
        /* @__PURE__ */ jsxs8("div", { className: "relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift", children: [
          /* @__PURE__ */ jsxs8("div", { className: "flex items-start gap-2 border-b border-line px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs8("div", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx8("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.14em] text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
              /* @__PURE__ */ jsxs8("p", { className: "truncate text-[13px] font-bold text-text", children: [
                "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ",
                number,
                " \xB7 ",
                order?.customerName || "\u0431\u0435\u0437 \u0456\u043C\u0435\u043D\u0456"
              ] })
            ] }),
            /* @__PURE__ */ jsx8(
              "button",
              {
                type: "button",
                onClick: onClose,
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: /* @__PURE__ */ jsx8(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          /* @__PURE__ */ jsx8("div", { className: "bg-bg/60 p-2 sm:p-3", children: error ? /* @__PURE__ */ jsxs8("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger", children: [
            "\u041D\u0435 \u0432\u0434\u0430\u043B\u043E\u0441\u044F \u0432\u0456\u0434\u043A\u0440\u0438\u0442\u0438 \u0444\u0430\u0439\u043B: ",
            error,
            ". \u0421\u043F\u0440\u043E\u0431\u0443\u0439\u0442\u0435 \u0449\u0435 \u0440\u0430\u0437."
          ] }) : !url ? /* @__PURE__ */ jsx8("div", { className: "grid h-48 place-items-center", children: /* @__PURE__ */ jsxs8("span", { className: "flex items-center gap-2 text-[12px] text-text-muted", children: [
            /* @__PURE__ */ jsx8("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" }),
            "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0443\u0454\u043C\u043E \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E\u2026"
          ] }) }) : isImage ? /* @__PURE__ */ jsx8(
            "img",
            {
              src: url,
              alt: `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number}`,
              className: "mx-auto block max-h-[62vh] w-auto max-w-full rounded-lg border border-line bg-surface object-contain"
            }
          ) : /* @__PURE__ */ jsx8(
            "iframe",
            {
              src: url,
              title: `\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u0434\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number}`,
              className: "h-[62vh] w-full rounded-lg border border-line bg-surface"
            }
          ) }),
          /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs8("span", { className: "min-w-0 flex-1", children: [
              /* @__PURE__ */ jsx8("span", { className: "block truncate text-[11px] font-semibold text-text", children: name }),
              /* @__PURE__ */ jsx8("span", { className: "block text-[10px] text-text-muted", children: receipt?.uploadedAtLabel || "" })
            ] }),
            onAskConfirm ? /* @__PURE__ */ jsxs8(
              "button",
              {
                type: "button",
                onClick: onAskConfirm,
                className: "inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110",
                children: [
                  /* @__PURE__ */ jsx8(AdminIcon, { paths: ACTION_ICON.confirm_payment, className: "h-3.5 w-3.5" }),
                  "\u041F\u0456\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u0438 \u043E\u043F\u043B\u0430\u0442\u0443"
                ]
              }
            ) : null,
            url ? /* @__PURE__ */ jsxs8(
              "a",
              {
                href: url,
                download: name,
                className: "inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                children: [
                  /* @__PURE__ */ jsx8(AdminIcon, { paths: ["M12 3v12", "M7 11l5 5 5-5", "M5 21h14"], className: "h-3.5 w-3.5" }),
                  "\u0417\u0430\u0432\u0430\u043D\u0442\u0430\u0436\u0438\u0442\u0438"
                ]
              }
            ) : null,
            /* @__PURE__ */ jsx8(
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
    return /* @__PURE__ */ jsx8("p", { className: "px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted", children: "\u0417\u0430\u043F\u0438\u0441\u0456\u0432 \u0449\u0435 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0436\u0443\u0440\u043D\u0430\u043B \u043F\u043E\u0447\u043D\u0435\u0442\u044C\u0441\u044F \u0437 \u043F\u0435\u0440\u0448\u043E\u0457 \u0434\u0456\u0457." });
  }
  return /* @__PURE__ */ jsx8("ol", { className: "max-h-52 space-y-1 overflow-y-auto px-1.5 py-1.5", children: events.map((event, index) => /* @__PURE__ */ jsxs8(
    "li",
    {
      className: "rounded-lg px-1.5 py-1 transition-colors hover:bg-bg/70",
      children: [
        /* @__PURE__ */ jsxs8("p", { className: "flex flex-wrap items-baseline gap-x-1.5 text-[11.5px] leading-snug text-text", children: [
          /* @__PURE__ */ jsx8("span", { className: "font-bold", children: event.actionLabel }),
          /* @__PURE__ */ jsxs8("span", { className: "text-[10.5px] text-text-muted", children: [
            "(",
            event.actorLabel,
            ")"
          ] })
        ] }),
        /* @__PURE__ */ jsxs8("p", { className: "mt-0.5 text-[10.5px] leading-snug text-text-muted", children: [
          event.atLabel,
          event.fromLabel || event.toLabel ? /* @__PURE__ */ jsxs8(Fragment3, { children: [
            " \xB7 ",
            event.fromLabel || "\u2014",
            " \u2192 ",
            event.toLabel || "\u2014"
          ] }) : null
        ] }),
        event.note ? /* @__PURE__ */ jsxs8("p", { className: "mt-0.5 break-words text-[10.5px] italic leading-snug text-text-muted", children: [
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
  const [detail, setDetail] = useState4(initialDetail);
  const [loading, setLoading] = useState4(!initialDetail);
  const [error, setError] = useState4("");
  const [actionError, setActionError] = useState4("");
  const [pendingId, setPendingId] = useState4("");
  const [note, setNote] = useState4("");
  const [busy, setBusy] = useState4(false);
  const [receiptOpen, setReceiptOpen] = useState4(false);
  const order = detail?.order || row || null;
  const events = detail?.events || [];
  const actions = detail?.actions || [];
  const load = useCallback2(() => {
    if (!orderId) return void 0;
    let alive = true;
    setLoading(true);
    setError("");
    fetchAdOrder(orderId).then((answer) => {
      if (alive) setDetail(answer);
    }).catch((err) => {
      if (alive) setError(friendlyError(err));
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [orderId]);
  useEffect3(() => {
    if (initialDetail) {
      setLoading(false);
      return;
    }
    load();
  }, [load, initialDetail]);
  useEffect3(() => {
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
  const pending = useMemo3(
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
      setActionError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }
  const number = order?.orderNumber || "";
  return /* @__PURE__ */ jsxs8(
    "div",
    {
      role: "dialog",
      "aria-modal": "true",
      "aria-label": `\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F ${number || "\u0440\u0435\u043A\u043B\u0430\u043C\u0438"}`,
      className: "fixed inset-0 z-[60] overflow-y-auto bg-dark/70 p-2 backdrop-blur-sm sm:p-5",
      children: [
        /* @__PURE__ */ jsx8(
          "button",
          {
            type: "button",
            "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438 \u043A\u0430\u0440\u0442\u043A\u0443 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F",
            onClick: onClose,
            className: "absolute inset-0 cursor-default"
          }
        ),
        /* @__PURE__ */ jsxs8("div", { className: "relative z-10 mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift", children: [
          /* @__PURE__ */ jsxs8("header", { className: "flex flex-wrap items-start justify-between gap-2 border-b border-line bg-bg/50 px-3 py-2.5 sm:px-4", children: [
            /* @__PURE__ */ jsxs8("div", { className: "min-w-0", children: [
              /* @__PURE__ */ jsxs8("p", { className: "flex flex-wrap items-center gap-1.5", children: [
                /* @__PURE__ */ jsx8("span", { className: "rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-text", children: number || "\u2014" }),
                order?.paymentLabel ? /* @__PURE__ */ jsx8(StatusChip, { tone: order.paymentTone, dot: true, children: order.paymentLabel }) : null,
                order?.placementLabel ? /* @__PURE__ */ jsx8(StatusChip, { tone: order.placementTone, children: order.placementLabel }) : null,
                /* @__PURE__ */ jsx8(StatusChip, { tone: "info", children: order?.isGuest ? "\u0413\u0456\u0441\u0442\u044C" : "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0438\u0439" })
              ] }),
              /* @__PURE__ */ jsx8("p", { className: "mt-1 truncate text-[13px] font-bold text-text", children: order?.customerName || "\u0411\u0435\u0437 \u0456\u043C\u0435\u043D\u0456" }),
              /* @__PURE__ */ jsx8("p", { className: "truncate text-[11px] text-text-muted", children: [order?.serviceLabel, order?.termLabel, order?.createdAtLabel].filter(Boolean).join(" \xB7 ") || "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0440\u0435\u043A\u043B\u0430\u043C\u0438" })
            ] }),
            /* @__PURE__ */ jsx8(
              "button",
              {
                type: "button",
                onClick: onClose,
                "aria-label": "\u0417\u0430\u043A\u0440\u0438\u0442\u0438",
                className: "grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary",
                children: /* @__PURE__ */ jsx8(AdminIcon, { paths: ["M18 6 6 18", "M6 6l12 12"], className: "h-4 w-4" })
              }
            )
          ] }),
          error ? /* @__PURE__ */ jsx8("div", { className: "px-3 py-3 sm:px-4", children: /* @__PURE__ */ jsxs8("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger", children: [
            error,
            " ",
            /* @__PURE__ */ jsx8(
              "button",
              {
                type: "button",
                onClick: load,
                className: "font-bold underline decoration-danger/40 underline-offset-2",
                children: "\u0421\u043F\u0440\u043E\u0431\u0443\u0432\u0430\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437"
              }
            )
          ] }) }) : null,
          /* @__PURE__ */ jsxs8("div", { className: "grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]", children: [
            /* @__PURE__ */ jsxs8("div", { className: "min-w-0 space-y-2", children: [
              /* @__PURE__ */ jsx8(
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
              /* @__PURE__ */ jsx8("p", { className: "text-[11px] leading-relaxed text-text-muted", children: placementSentence(order) }),
              /* @__PURE__ */ jsxs8("div", { className: `${CARD} px-3 py-2.5`, children: [
                /* @__PURE__ */ jsx8("p", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u041A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044F \u043F\u043E\u043A\u0443\u043F\u0446\u044F" }),
                order?.hasReceipt ? /* @__PURE__ */ jsxs8(Fragment3, { children: [
                  /* @__PURE__ */ jsx8("p", { className: "mt-0.5 truncate text-[12px] font-semibold text-text", children: order?.receiptFileName || "\u0424\u0430\u0439\u043B \u043F\u0440\u0438\u043A\u0440\u0456\u043F\u043B\u0435\u043D\u043E" }),
                  /* @__PURE__ */ jsx8("p", { className: "text-[10.5px] text-text-muted", children: order?.receiptUploadedAtLabel || "" }),
                  /* @__PURE__ */ jsxs8(
                    "button",
                    {
                      type: "button",
                      onClick: () => setReceiptOpen(true),
                      className: "mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary",
                      children: [
                        /* @__PURE__ */ jsx8(AdminIcon, { paths: ["M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z", "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"], className: "h-3.5 w-3.5" }),
                        "\u041F\u0435\u0440\u0435\u0432\u0456\u0440\u0438\u0442\u0438 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E"
                      ]
                    }
                  )
                ] }) : /* @__PURE__ */ jsx8("p", { className: "mt-0.5 text-[11.5px] leading-relaxed text-text-muted", children: "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u0449\u0435 \u043D\u0435 \u043F\u0440\u0438\u043A\u0440\u0456\u043F\u0438\u0432 \u043A\u0432\u0438\u0442\u0430\u043D\u0446\u0456\u044E. \u0413\u0440\u043E\u0448\u0456 \u043C\u043E\u0433\u043B\u0438 \u043D\u0430\u0434\u0456\u0439\u0442\u0438 \u0431\u0435\u0437 \u043D\u0435\u0457 \u2014 \u0432\u0438\u0440\u0456\u0448\u0443\u0439\u0442\u0435 \u0437\u0430 \u0432\u0438\u043F\u0438\u0441\u043A\u043E\u044E \u0431\u0430\u043D\u043A\u0443." }),
                order?.claimAtLabel ? /* @__PURE__ */ jsxs8("p", { className: "mt-1 text-[10.5px] leading-snug text-text-muted", children: [
                  "\u041F\u043E\u043A\u0443\u043F\u0435\u0446\u044C \u043F\u043E\u0437\u043D\u0430\u0447\u0438\u0432 \u043E\u043F\u043B\u0430\u0442\u0443 ",
                  order.claimAtLabel
                ] }) : null
              ] })
            ] }),
            /* @__PURE__ */ jsxs8("div", { className: "min-w-0 space-y-2.5", children: [
              /* @__PURE__ */ jsxs8("dl", { className: CARD, children: [
                /* @__PURE__ */ jsx8(Fact, { label: "\u041F\u043E\u0441\u043B\u0443\u0433\u0430", children: order?.serviceLabel || "\u0420\u0435\u043A\u043B\u0430\u043C\u0430" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0425\u0442\u043E \u0437\u0430\u043C\u043E\u0432\u0438\u0432", children: order?.isGuest ? "\u0413\u0456\u0441\u0442\u044C \u0431\u0435\u0437 \u0430\u043A\u0430\u0443\u043D\u0442\u0430" : "\u0417\u0430\u0440\u0435\u0454\u0441\u0442\u0440\u043E\u0432\u0430\u043D\u0438\u0439 \u043F\u043E\u043A\u0443\u043F\u0435\u0446\u044C" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0417\u0430\u043C\u043E\u0432\u043D\u0438\u043A", children: normalizeBuyerName(order?.customerName) || "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0422\u0435\u043B\u0435\u0444\u043E\u043D", children: order?.phone ? /* @__PURE__ */ jsx8("a", { href: phoneTelHref(order.phone), className: "tabular-nums hover:text-primary", children: phoneText(order.phone) || order.phone }) : "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u041F\u043E\u0448\u0442\u0430", children: order?.email ? /* @__PURE__ */ jsx8(
                  "a",
                  {
                    href: `mailto:${normalizeBuyerEmail(order.email)}`,
                    className: "break-all hover:text-primary",
                    children: normalizeBuyerEmail(order.email)
                  }
                ) : "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0421\u0442\u0440\u043E\u043A", children: order?.termLabel || "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0426\u0456\u043D\u0430 \u0437\u0430 \u043F\u0440\u0430\u0439\u0441\u043E\u043C", children: order?.basePriceLabel || "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0417\u043D\u0438\u0436\u043A\u0430", children: order?.hasDiscount ? /* @__PURE__ */ jsxs8("span", { className: "text-primary", children: [
                  "\u2212",
                  order.discountLabel,
                  order.promotionTitle ? ` \xB7 \xAB${order.promotionTitle}\xBB` : ""
                ] }) : "\u0411\u0435\u0437 \u0437\u043D\u0438\u0436\u043A\u0438" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u0414\u043E \u0441\u043F\u043B\u0430\u0442\u0438", children: /* @__PURE__ */ jsx8("span", { className: "font-serif text-[13px] font-extrabold text-text", children: order?.totalPriceLabel || "\u2014" }) }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u041E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043E", children: order?.createdAtLabel || "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u041F\u043E\u043A\u0430\u0437 \u0432\u0456\u0434", children: order?.startsAtLabel || "\u2014" }),
                /* @__PURE__ */ jsx8(Fact, { label: "\u041F\u043E\u043A\u0430\u0437 \u0434\u043E", children: order?.endsAtLabel ? `${order.endsAtLabel}${order.placementStatus === "active" && order.daysLeft ? ` \xB7 ${order.daysLeft} ${plural(order.daysLeft, "\u0434\u0435\u043D\u044C", "\u0434\u043D\u0456", "\u0434\u043D\u0456\u0432")}` : ""}` : "\u2014" }),
                order?.pausedAtLabel ? /* @__PURE__ */ jsx8(Fact, { label: "\u041F\u0440\u0438\u0437\u0443\u043F\u0438\u043D\u0435\u043D\u043E", children: order.pausedAtLabel }) : null,
                order?.disabledAtLabel ? /* @__PURE__ */ jsx8(Fact, { label: "\u0412\u0438\u043C\u043A\u043D\u0435\u043D\u043E", children: order.disabledAtLabel }) : null
              ] }),
              order?.rejectReason ? /* @__PURE__ */ jsxs8("p", { className: "rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger", children: [
                /* @__PURE__ */ jsx8("span", { className: "font-bold", children: "\u041F\u0440\u0438\u0447\u0438\u043D\u0430 \u0432\u0456\u0434\u0445\u0438\u043B\u0435\u043D\u043D\u044F." }),
                " ",
                order.rejectReason
              ] }) : null,
              order?.adminNote && order.adminNote !== order.rejectReason ? /* @__PURE__ */ jsxs8("p", { className: "rounded-lg border border-line bg-bg px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted", children: [
                /* @__PURE__ */ jsx8("span", { className: "font-bold text-text", children: "\u041D\u043E\u0442\u0430\u0442\u043A\u0430." }),
                " ",
                order.adminNote
              ] }) : null,
              /* @__PURE__ */ jsxs8("div", { className: CARD, children: [
                /* @__PURE__ */ jsx8("p", { className: "border-b border-line px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: "\u0429\u043E \u0437 \u043D\u0438\u043C \u0431\u0443\u043B\u043E" }),
                loading && !detail ? /* @__PURE__ */ jsx8("p", { className: "px-2.5 py-2 text-[11.5px] text-text-muted", children: "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0436\u0443\u0440\u043D\u0430\u043B\u2026" }) : /* @__PURE__ */ jsx8(History, { events })
              ] })
            ] })
          ] }),
          /* @__PURE__ */ jsxs8("footer", { className: "border-t border-line bg-bg/50 px-3 py-2.5 sm:px-4", children: [
            actionError ? /* @__PURE__ */ jsx8("p", { className: "mb-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger", children: actionError }) : null,
            !actions.length ? /* @__PURE__ */ jsx8("p", { className: "text-[11.5px] leading-relaxed text-text-muted", children: order?.placementStatus === "expired" ? "\u041E\u043F\u043B\u0430\u0447\u0435\u043D\u0438\u0439 \u0441\u0442\u0440\u043E\u043A \u0437\u0430\u043A\u0456\u043D\u0447\u0438\u0432\u0441\u044F. \u041D\u043E\u0432\u0438\u0439 \u043F\u043E\u043A\u0430\u0437 \u2014 \u0446\u0435 \u043D\u043E\u0432\u0435 \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0456 \u0441\u0442\u043E\u0440\u0456\u043D\u043A\u0438 \u0431\u0430\u043D\u0435\u0440\u0430." : order?.placementStatus === "cancelled" ? "\u0417\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F \u0437\u0430\u043A\u0440\u0438\u0442\u043E \u2014 \u0440\u0456\u0448\u0435\u043D\u043D\u044F \u0449\u043E\u0434\u043E \u043E\u043F\u043B\u0430\u0442\u0438 \u0432\u0436\u0435 \u043D\u0435 \u043F\u043E\u0442\u0440\u0456\u0431\u043D\u0435." : loading && !detail ? "\u0427\u0438\u0442\u0430\u0454\u043C\u043E \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u2026" : "\u0414\u0456\u0439 \u043D\u0435\u043C\u0430\u0454 \u2014 \u0437\u0430 \u0446\u0438\u043C \u0437\u0430\u043C\u043E\u0432\u043B\u0435\u043D\u043D\u044F\u043C \u0443\u0441\u0435 \u0432\u0438\u0440\u0456\u0448\u0435\u043D\u043E." }) : pending ? /* @__PURE__ */ jsxs8("div", { className: "space-y-2", children: [
              /* @__PURE__ */ jsx8("p", { className: "text-[12px] font-semibold leading-relaxed text-text", children: pending.hint || pending.label }),
              /* @__PURE__ */ jsxs8("label", { className: "block", children: [
                /* @__PURE__ */ jsxs8("span", { className: "text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted", children: [
                  pending.noteLabel || "\u041A\u043E\u043C\u0435\u043D\u0442\u0430\u0440",
                  pending.needsNote ? " \u2014 \u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u043E" : " \u2014 \u043D\u0435\u043E\u0431\u043E\u0432\u2019\u044F\u0437\u043A\u043E\u0432\u043E"
                ] }),
                /* @__PURE__ */ jsx8(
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
              /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap gap-2", children: [
                /* @__PURE__ */ jsxs8(
                  "button",
                  {
                    type: "button",
                    onClick: submit,
                    disabled: busy || pending.needsNote && !note.trim(),
                    className: `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-50 ${ACTION_BUTTON[pending.tone] || ACTION_BUTTON.neutral}`,
                    children: [
                      busy ? /* @__PURE__ */ jsx8("span", { className: "h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" }) : /* @__PURE__ */ jsx8(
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
                /* @__PURE__ */ jsx8(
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
            ] }) : /* @__PURE__ */ jsxs8("div", { className: "flex flex-wrap items-center gap-2", children: [
              actions.map((action) => /* @__PURE__ */ jsxs8(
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
                    /* @__PURE__ */ jsx8(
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
              /* @__PURE__ */ jsx8("span", { className: "ml-auto text-[10.5px] leading-snug text-text-muted", children: "\u0421\u0443\u043C\u0443 \u043D\u0435 \u0440\u0435\u0434\u0430\u0433\u0443\u044E\u0442\u044C: \u0432\u043E\u043D\u0430 \u0437 \u043F\u0440\u0430\u0439\u0441\u0443 \u043D\u0430 \u043C\u043E\u043C\u0435\u043D\u0442 \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u043D\u044F." })
            ] })
          ] })
        ] }),
        receiptOpen ? /* @__PURE__ */ jsx8(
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

// ../tmp/banner-contact-viSTYj/entry.jsx
import { jsx as jsx9 } from "react/jsx-runtime";
var draw = (element) => renderToStaticMarkup(/* @__PURE__ */ jsx9(MemoryRouter, { children: element }));
var renderForm = (props) => draw(/* @__PURE__ */ jsx9(BannerOrderForm, { ...props }));
var renderPhone = (props) => draw(/* @__PURE__ */ jsx9(PhoneField, { ...props }));
var renderCard = (props) => draw(/* @__PURE__ */ jsx9(AdOrderDetailDialog, { ...props }));
export {
  renderCard,
  renderForm,
  renderPhone
};
