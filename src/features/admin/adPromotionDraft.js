// РЕКЛАМА › АКЦІЇ ТА ЗНИЖКИ — a campaign AS THE PANEL EDITS IT: the draft, the
// rules that decide whether it may be saved, the price it will produce and the
// sentence the screen prints when something is wrong.
//
// Kept out of the screen for the same reason as the price list's draft
// (adsPricingDraft.js): the owner types strings, the store holds whole numbers
// and ISO instants, and every comparison between the two lives here. That makes
// the rules testable without a browser and keeps AdsPromotionsPanel.jsx a screen.
//
// THE ARITHMETIC IS NOT REINVENTED. The price a campaign will produce is read
// from `resolveAdPrice()` / `discountFor()` of src/lib/adPromotions.js — the very
// functions the server charges with — so the preview in the dialog cannot
// disagree with the amount the buyer is charged.
//
// ONE CAMPAIGN, ONE SERVICE. Everything here takes a single `serviceKey`: a draft
// cannot reach another service's terms, so a discount typed on the VIP tab has no
// way of touching ТОП, a bump, a highlight or a banner.
//
// KYIV TIME. The two datetime boxes hold Ukrainian wall clock; `toIsoMoment()`
// turns them into absolute instants, exactly as the server does on save.

import {
  PRICING_MAX_DAYS,
  dayLabel,
  normalizeDays,
  pricingServiceDef,
  tariffId,
} from '../../lib/promotionPricing.js'
import {
  AD_PROMOTION_STATUS,
  discountFor,
  isoToKyivLocal,
  liveAdStatus,
  resolveAdPrice,
  toIsoMoment,
  validateAdPromotionInput,
} from '../../lib/adPromotions.js'

const clean = (value) => String(value ?? '').trim()
const DAY = 24 * 60 * 60 * 1000

// ---------------------------------------------------------------------------
// The default window
// ---------------------------------------------------------------------------

/**
 * A new campaign starts at the next whole hour and runs for a week — the shape
 * an owner almost always wants, so the two datetime boxes are never empty.
 *
 * Both values are KYIV wall clock (`datetime-local`), because that is what the
 * boxes show and what the server reads back.
 */
export function defaultWindow(now = Date.now(), days = 7) {
  const start = new Date(now)
  start.setMinutes(0, 0, 0)
  start.setHours(start.getHours() + 1)
  const end = new Date(start.getTime() + days * DAY)
  return { startsAt: isoToKyivLocal(start), endsAt: isoToKyivLocal(end) }
}

/** An empty draft for one service: 20 % off, every term, next week. */
export function newDraft(serviceKey, now = Date.now()) {
  const def = pricingServiceDef(serviceKey)
  const window = defaultWindow(now)
  return {
    id: '',
    serviceKey: def ? def.code : '',
    title: def ? `Знижка на ${def.shortLabel}` : '',
    discountType: 'percent',
    discountValue: '20',
    planIds: [],
    startsAt: window.startsAt,
    endsAt: window.endsAt,
    note: '',
  }
}

/** A stored campaign → the same draft shape, so one dialog edits both. */
export function draftFromPromotion(promotion) {
  if (!promotion) return newDraft('')
  return {
    id: clean(promotion.id),
    serviceKey: promotion.serviceKey,
    title: promotion.title || '',
    discountType: promotion.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: String(promotion.discountValue ?? ''),
    planIds: Array.isArray(promotion.planIds) ? [...promotion.planIds] : [],
    startsAt: isoToKyivLocal(promotion.startsAt) || '',
    endsAt: isoToKyivLocal(promotion.endsAt) || '',
    note: promotion.note || '',
  }
}

// ---------------------------------------------------------------------------
// Terms
// ---------------------------------------------------------------------------

/**
 * The terms one service is sold in, with their base prices — the rows the term
 * picker lists and the preview prices.
 *
 * `services` is the panel payload's own list (see adminPayload in
 * server-ad-promotions.js), so the picker can only ever offer a length that is
 * actually on sale in the price list.
 */
export function termsOf(services, serviceKey) {
  const service = (Array.isArray(services) ? services : []).find(
    (row) => row.code === clean(serviceKey),
  )
  if (!service) return []
  return (service.tariffs || [])
    .map((tariff) => ({
      planId: tariff.planId || tariffId(service.code, tariff.days),
      days: normalizeDays(tariff.days),
      price: Math.max(0, Math.round(Number(tariff.price) || 0)),
    }))
    .filter((term) => term.days > 0)
    .sort((a, b) => a.days - b.days)
}

/** The terms a draft actually discounts: the ticked ones, or all of them. */
export function selectedTerms(draft, terms) {
  const wanted = Array.isArray(draft?.planIds) ? draft.planIds : []
  if (!wanted.length) return terms
  return terms.filter((term) => wanted.includes(term.planId))
}

/** Tick or untick one term. An empty list means «every term of the service». */
export function toggleTerm(planIds, planId) {
  const list = Array.isArray(planIds) ? planIds : []
  return list.includes(planId) ? list.filter((id) => id !== planId) : [...list, planId]
}

/** Is this term of this service still for sale? A campaign cannot point at nothing. */
export function isSellableTerm(services, serviceKey, planId) {
  return termsOf(services, serviceKey).some((term) => term.planId === planId)
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

/** A discount box → a whole number, NaN when it is junk. */
export function parseDiscount(value) {
  const raw = String(value ?? '').trim().replace(/\s/g, '').replace(',', '.')
  if (raw === '') return NaN
  const number = Number(raw)
  return Number.isFinite(number) ? Math.round(number) : NaN
}

/**
 * The panel's own verdict on a draft, before anything is sent.
 *
 * Two answers, because two audiences: `fieldErrors` names the box that is wrong
 * (so the sentence appears under it) and `error` is the ONE sentence the save
 * button explains itself with — taken from `validateAdPromotionInput()`, the
 * same function the server refuses with, so the panel can never accept something
 * the server would reject or reject something it would accept.
 */
export function validateDraft(draft, { services = [] } = {}) {
  const fieldErrors = {}
  if (!draft) return { fieldErrors, error: 'Немає даних акції', ok: false }
  const def = pricingServiceDef(draft.serviceKey)
  if (!def) return { fieldErrors, error: 'Оберіть рекламну послугу', ok: false }

  const title = clean(draft.title)
  if (title.length < 3) fieldErrors.title = 'Назва — мінімум 3 символи'
  else if (title.length > 90) fieldErrors.title = 'Назва — до 90 символів'

  const value = parseDiscount(draft.discountValue)
  if (!Number.isFinite(value) || value <= 0) {
    fieldErrors.discountValue =
      draft.discountType === 'fixed' ? 'Вкажіть суму знижки в гривнях' : 'Вкажіть відсоток знижки'
  } else if (draft.discountType === 'percent' && value > 100) {
    fieldErrors.discountValue = 'Відсоток не може бути більшим за 100'
  } else if (draft.discountType === 'fixed' && value > 100000) {
    fieldErrors.discountValue = 'Сума знижки завелика — максимум 100 000 ₴'
  }

  const startsAt = toIsoMoment(draft.startsAt)
  const endsAt = toIsoMoment(draft.endsAt)
  if (!startsAt) fieldErrors.startsAt = 'Вкажіть дату й час початку'
  if (!endsAt) fieldErrors.endsAt = 'Вкажіть дату й час завершення'
  if (startsAt && endsAt && new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
    fieldErrors.endsAt = 'Завершення має бути пізніше за початок'
  }

  // A term that is no longer for sale cannot be discounted — the owner may have
  // removed it from the price list after the campaign was written.
  const stale = (Array.isArray(draft.planIds) ? draft.planIds : []).filter(
    (planId) => !isSellableTerm(services, def.code, planId),
  )
  if (stale.length) {
    fieldErrors.planIds = `Цих строків уже немає в прайсі «${def.shortLabel}»: ${stale
      .map((planId) => dayLabel(String(planId).split('-').pop()))
      .join(', ')}`
  }

  const check = validateAdPromotionInput(
    { ...draft, discountValue: Number.isFinite(value) ? value : 0 },
    { tariffs: pricingTariffs(services) },
  )

  return {
    fieldErrors,
    error: check.ok ? '' : check.error,
    ok: check.ok && Object.keys(fieldErrors).length === 0,
  }
}

/** The price list in the shape the shared validator reads it. */
function pricingTariffs(services) {
  return (Array.isArray(services) ? services : []).flatMap((service) =>
    (service.tariffs || []).map((tariff) => ({
      serviceCode: service.code,
      days: tariff.days,
      price: tariff.price,
      active: true,
    })),
  )
}

/** The draft as the server takes it. Kyiv wall clock goes out as typed. */
export function toPayload(draft) {
  const value = parseDiscount(draft?.discountValue)
  return {
    serviceKey: pricingServiceDef(draft?.serviceKey)?.code || '',
    title: clean(draft?.title),
    discountType: draft?.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: Number.isFinite(value) ? value : 0,
    planIds: (Array.isArray(draft?.planIds) ? draft.planIds : []).filter(Boolean),
    startsAt: clean(draft?.startsAt),
    endsAt: clean(draft?.endsAt),
    note: clean(draft?.note).slice(0, 300),
  }
}

// ---------------------------------------------------------------------------
// The price this campaign will produce
// ---------------------------------------------------------------------------

/** The campaign a draft describes, or null while it still lacks a discount or a window. */
export function candidateOf(draft) {
  const def = pricingServiceDef(draft?.serviceKey)
  if (!def) return null
  const value = parseDiscount(draft?.discountValue)
  if (!Number.isFinite(value) || value <= 0) return null
  const startsAt = toIsoMoment(draft?.startsAt)
  const endsAt = toIsoMoment(draft?.endsAt)
  if (!startsAt || !endsAt) return null
  return {
    id: clean(draft?.id) || 'draft',
    serviceKey: def.code,
    serviceLabel: def.label,
    serviceShortLabel: def.shortLabel,
    title: clean(draft?.title) || 'Акція',
    discountType: draft?.discountType === 'fixed' ? 'fixed' : 'percent',
    discountValue: Math.min(draft?.discountType === 'fixed' ? 100000 : 100, value),
    planIds: (Array.isArray(draft?.planIds) ? draft.planIds : []).filter(Boolean),
    days: [],
    startsAt,
    endsAt,
    status: 'scheduled',
    endedEarly: false,
    endedAt: '',
  }
}

/** A moment inside a campaign's window — «what a buyer pays while it runs». */
function insideWindow(promotion) {
  const start = new Date(promotion?.startsAt || Date.now()).getTime()
  return Number.isFinite(start) ? start + 1000 : Date.now()
}

/**
 * One row per discounted term: the price list's price, the price under THIS
 * campaign, and what the buyer saves.
 *
 * Computed with `discountFor()` — the campaign's own discount, whatever the
 * clock says — so a campaign that already ended still shows the owner what it
 * was, instead of silently reading as «no discount».
 */
export function promotionTerms(promotion, services) {
  if (!promotion) return []
  const terms = termsOf(services, promotion.serviceKey)
  const scoped = (promotion.planIds || []).length
    ? terms.filter((term) => promotion.planIds.includes(term.planId))
    : terms
  return scoped.map((term) => {
    const savings = discountFor(term.price, promotion)
    return {
      planId: term.planId,
      days: term.days,
      daysLabel: dayLabel(term.days),
      basePrice: term.price,
      finalPrice: Math.max(0, term.price - savings),
      savings,
    }
  })
}

/**
 * The dialog's preview: what every chosen term will cost, and whether another
 * live campaign would actually give the buyer MORE (one discount per purchase —
 * the better one wins, never both).
 *
 * `otherPromotions` is every stored campaign; the ones belonging to another
 * service are ignored by the resolver itself, so passing all of them is safe and
 * also proves that independence in the preview.
 */
export function previewRows(draft, { services = [], promotions = [], now = Date.now() } = {}) {
  const def = pricingServiceDef(draft?.serviceKey)
  const terms = termsOf(services, draft?.serviceKey)
  const scoped = selectedTerms(draft, terms)
  const candidate = candidateOf(draft)

  if (!def) return { rows: [], totals: emptyTotals(), candidate: null }

  if (!candidate) {
    // Not enough filled in to price anything yet: show the plain price list, so
    // the owner still sees what each term costs today.
    return {
      rows: scoped.map((term) => ({
        planId: term.planId,
        days: term.days,
        daysLabel: dayLabel(term.days),
        basePrice: term.price,
        finalPrice: term.price,
        savings: 0,
        betterElsewhere: false,
        betterTitle: '',
      })),
      totals: emptyTotals(scoped),
      candidate: null,
    }
  }

  // Priced at the current moment when the campaign is running now, and at the
  // moment its window opens when it is still ahead — so a campaign scheduled for
  // next week already shows what it will cost, instead of reading as «no discount».
  const start = new Date(candidate.startsAt).getTime()
  const end = new Date(candidate.endsAt).getTime()
  const current = Number(now) || Date.now()
  const at = current >= start && current <= end ? current : insideWindow(candidate)

  const others = (Array.isArray(promotions) ? promotions : []).filter(
    (promotion) =>
      promotion &&
      promotion.serviceKey === def.code &&
      promotion.id !== candidate.id &&
      liveAdStatus(promotion, at) === 'active',
  )

  const rows = scoped.map((term) => {
    const own = resolveAdPrice({
      basePrice: term.price,
      serviceKey: def.code,
      planId: term.planId,
      days: term.days,
      promotions: [candidate],
      now: at,
    })
    const mixed = others.length
      ? resolveAdPrice({
          basePrice: term.price,
          serviceKey: def.code,
          planId: term.planId,
          days: term.days,
          promotions: [...others, candidate],
          now: at,
        })
      : own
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
      betterTitle: mixed.finalPrice < own.finalPrice ? mixed.promotionTitle : '',
      effectivePrice: mixed.finalPrice,
    }
  })

  return { rows, totals: totalsOf(rows), candidate }
}

function emptyTotals(terms = []) {
  const base = terms.reduce((sum, term) => sum + (Number(term.price) || 0), 0)
  return { base, final: base, savings: 0, discounted: 0, terms: terms.length }
}

function totalsOf(rows) {
  return rows.reduce(
    (acc, row) => ({
      base: acc.base + row.basePrice,
      final: acc.final + row.finalPrice,
      savings: acc.savings + row.savings,
      discounted: acc.discounted + (row.savings > 0 ? 1 : 0),
      terms: acc.terms + 1,
    }),
    { base: 0, final: 0, savings: 0, discounted: 0, terms: 0 },
  )
}

// ---------------------------------------------------------------------------
// The list of campaigns
// ---------------------------------------------------------------------------

const STATUS_ORDER = { active: 0, scheduled: 1, paused: 2, ended: 3 }

/** «Діє» / «Запланована» / «Вимкнена» / «Завершена», computed from the clock. */
export function statusOf(promotion, now = Date.now()) {
  const status = liveAdStatus(promotion, now)
  return { status, label: AD_PROMOTION_STATUS[status] || status }
}

/**
 * The campaigns of ONE service, in the order the owner wants to see them:
 * running first, then scheduled, then switched off, then finished — newest
 * first inside each group. A campaign of another service never appears here.
 */
export function promotionsOf(promotions, serviceKey, now = Date.now()) {
  return (Array.isArray(promotions) ? promotions : [])
    .filter((promotion) => promotion && promotion.serviceKey === clean(serviceKey))
    .map((promotion) => ({ ...promotion, ...statusOf(promotion, now) }))
    .sort(
      (a, b) =>
        (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) ||
        new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime() ||
        String(a.id).localeCompare(String(b.id)),
    )
}

/** How many campaigns of each state one service has — the tab's counter. */
export function serviceCounts(promotions, serviceKey, now = Date.now()) {
  const counts = { active: 0, scheduled: 0, paused: 0, ended: 0 }
  for (const promotion of Array.isArray(promotions) ? promotions : []) {
    if (promotion?.serviceKey !== clean(serviceKey)) continue
    const { status } = statusOf(promotion, now)
    counts[status] = (counts[status] || 0) + 1
  }
  return counts
}

/**
 * The journal of ONE service.
 *
 * An event carries only the campaign's id, so the service is looked up in the
 * campaigns the owner still has; a campaign that was deleted leaves an event
 * whose first line is still the readable audit line the server wrote, and that
 * line begins with the service's own name — so even a deleted campaign's last
 * change stays in the right tab.
 */
export function eventsForService(events, promotions, serviceKey) {
  const def = pricingServiceDef(serviceKey)
  if (!def) return []
  const ids = new Set(
    (Array.isArray(promotions) ? promotions : [])
      .filter((promotion) => promotion?.serviceKey === def.code)
      .map((promotion) => String(promotion.id)),
  )
  return (Array.isArray(events) ? events : []).filter((event) => {
    if (ids.has(String(event?.promotionId))) return true
    const line = String(event?.payload?.promotion || '')
    return line.startsWith(def.label) || line.startsWith(def.shortLabel)
  })
}

/** A server answer → the sentence the owner reads. */
export function campaignError(err) {
  const message = String(err?.message || err || '')
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (match) return match[1]
  if (/\(401\)|Unauthorized/i.test(message)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз.'
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return 'Не вдалося зберегти зміну. Спробуйте ще раз.'
}

/** «3 дні, 7 днів» / «усі строки» — the scope of a campaign as one line. */
export function scopeLabel(promotion) {
  const days = (promotion?.days || [])
    .map((value) => normalizeDays(value))
    .filter((value) => value > 0 && value <= PRICING_MAX_DAYS)
    .sort((a, b) => a - b)
  if (!days.length) return 'усі строки'
  return days.map((value) => dayLabel(value)).join(', ')
}
