// What one purchase of a paid row costs — ONE rule, read by everybody.
//
// VIP and ТОП are sold in LENGTHS: «VIP, 7 днів — 149 ₴», «VIP, 14 днів —
// 249 ₴». The lengths and their prices live in the owner's price list
// (РЕКЛАМА › Ціни та тарифи), which the panel edits — so a price saved there is
// the price the sheet quotes, the price the balance pays and the price the bank
// receipt prints. There is no second copy of a price anywhere in the interface.
//
// TWO SOURCES, ONE ANSWER:
//   • `promotionPricing` / `promotionTariffs` — the price list: is VIP on sale,
//     and what does each length cost. This is the truth as soon as the owner has
//     touched the price list at all;
//   • `promotionSettings` — the older single row (one price, one length, an on /
//     off switch) that the whole site already reads. It stays the answer for a
//     project whose price list has never been filled in, so installing this
//     screen changes nobody's price on the day it arrives.
//
// A CAMPAIGN IS A LAYER, NOT A THIRD SOURCE. `offers` is the public answer of
// РЕКЛАМА › Акції та знижки — per term, the base price, the price after the
// running campaign and the saving. When a term appears there with the same base
// price this module just read, the card carries both prices, so a screen can
// print the struck-through amount and the one that will be charged. The numbers
// are never recomputed here: they are the server's, which the checkout charges.
//
// The functions below return plain data and never fetch: the server prices a
// purchase through `tierQuote()` and refuses it when `onSale` is false, and the
// sheet prints the very same object. That is why a seller cannot be quoted one
// amount and charged another.

import {
  dayLabel,
  priceLabel as priceLabelOf,
  tariffsFor,
} from './promotionPricing.js'
import { tierById, tierSettings } from './promotions.js'

/** One tariff as every screen prints it: «14 днів · 249 ₴». */
const tariffCard = (tariff) => ({
  days: tariff.days,
  price: tariff.price,
  priceLabel: priceLabelOf(tariff.price),
  durationLabel: dayLabel(tariff.days),
})

/**
 * The same card, with the running campaign applied when there is one.
 *
 * `offer` is one term of the public campaigns answer. It is trusted only when
 * its base price equals this card's price: a campaign pointing at an old price
 * list row must not invent a discount on a price the owner has since changed.
 */
const promotedCard = (card, offer) => {
  const discount = Math.max(0, Math.round(Number(offer?.discountAmount) || 0))
  const basePrice = Math.max(0, Math.round(Number(offer?.basePrice) || 0))
  const finalPrice = Math.max(0, Math.round(Number(offer?.finalPrice) || 0))
  if (!discount || basePrice !== card.price || finalPrice >= basePrice) {
    return { ...card, hasDiscount: false, basePrice: card.price, basePriceLabel: card.priceLabel, saving: 0 }
  }
  return {
    ...card,
    price: finalPrice,
    priceLabel: priceLabelOf(finalPrice),
    basePrice,
    basePriceLabel: priceLabelOf(basePrice),
    saving: discount,
    savingLabel: priceLabelOf(discount),
    hasDiscount: true,
    promotionId: offer.promotionId || '',
    promotionTitle: offer.promotionTitle || '',
    endsLabel: offer.endsLabel || '',
    endsAtLabel: offer.endsAtLabel || '',
  }
}

/** The live offer of one term, from the public campaigns answer. */
const offerForDays = (offers, tierId, days) => {
  const rows = offers?.[tierId]?.tariffs
  if (!Array.isArray(rows)) return null
  return rows.find((row) => Math.round(Number(row.days) || 0) === Math.round(Number(days) || 0)) || null
}

/**
 * One paid row (VIP or ТОП) with everything a screen needs: its name, where it
 * shows, whether it is on sale, its LENGTHS and their live prices.
 *
 * `storeDriven` says which source answered: true means the owner's price list
 * has rows for this row, false means the older settings row is still the one in
 * charge. A screen does not have to care — it just prints the offer.
 *
 * `offers` (optional) is the public campaigns answer; when a term is under a
 * campaign its card carries `basePrice`, `saving` and the campaign's end, and
 * `price` is the amount that will be charged.
 */
export function tierOffer(settings, pricing, tierId, offers = null) {
  const def = tierById(tierId)
  if (!def) return null

  // The older row: the on / off switch, and the price to fall back on.
  const base = tierSettings(settings, tierId)

  const service =
    (pricing?.services || []).find((row) => row.code === def.id) || null
  const rows = tariffsFor(pricing, def.id)
  const tariffs = rows
    .filter((row) => row.active)
    .map((row) => promotedCard(tariffCard(row), offerForDays(offers, def.id, row.days)))
  const storeDriven = rows.length > 0

  // A row is on sale only when BOTH switches agree: the owner may have switched
  // it off in the price list while the older settings row still says «так», or
  // the other way round.
  const enabled = base.enabled && (service ? service.enabled !== false : true)

  // Which length a screen shows first: the one the older settings row sells,
  // else the shortest. Nothing is invented when the price list is empty.
  const primary =
    tariffs.find((row) => row.days === base.days) || tariffs[0] || null

  const price = storeDriven ? primary?.price ?? 0 : base.price
  const days = storeDriven ? primary?.days ?? base.days : base.days

  // The campaign that saves the most, so a row can say «є акція» before a term
  // is picked.
  const bestSaving = tariffs.reduce(
    (max, row) => (row.saving > (max?.saving || 0) ? row : max),
    null,
  )

  return {
    ...def,
    // Where the row actually shows. The price list keeps the current wording of
    // the placements, so the sheet never repeats an outdated promise.
    where: service?.hint || def.hint,
    enabled,
    storeDriven,
    onSale: enabled && (storeDriven ? tariffs.length > 0 : true),
    days,
    price,
    priceLabel: priceLabelOf(price),
    durationLabel: dayLabel(days),
    tariffs,
    hasDiscount: Boolean(bestSaving?.saving),
    bestDiscount: bestSaving?.saving || 0,
    fromPrice: tariffs.length ? Math.min(...tariffs.map((row) => row.price)) : null,
  }
}

/** Both paid rows, VIP first — the order the site shows them in. */
export const tierOffers = (settings, pricing, offers = null) =>
  ['vip', 'top'].map((id) => tierOffer(settings, pricing, id, offers)).filter(Boolean)

/**
 * The price of ONE purchase: `days` of a row, as the seller chose it.
 *
 * The answer is what will be charged — `onSale: false` with a sentence in
 * `reason` when that length is not for sale, so a checkout refuses the purchase
 * instead of charging a fallback price nobody set.
 */
export function tierQuote(settings, pricing, tierId, requestedDays = 0, offers = null) {
  const offer = tierOffer(settings, pricing, tierId, offers)
  if (!offer) return null

  const wanted = Math.round(Number(requestedDays) || 0)

  if (!offer.enabled) {
    return {
      ...offer,
      onSale: false,
      reason: `Ряд ${offer.label} зараз не продається`,
    }
  }

  // The price list has never been filled in for this row: the older settings
  // row answers, exactly as it did before this screen existed.
  if (!offer.storeDriven) {
    return { ...offer, onSale: true, days: offer.days, price: offer.price }
  }

  const chosen =
    (wanted ? offer.tariffs.find((row) => row.days === wanted) : null) ||
    (wanted ? null : offer.tariffs.find((row) => row.days === offer.days) || offer.tariffs[0]) ||
    null

  if (!chosen) {
    return {
      ...offer,
      onSale: false,
      days: wanted || offer.days,
      reason: wanted
        ? `«${offer.label}» на ${dayLabel(wanted)} зараз не продається`
        : `Для «${offer.label}» немає активних тарифів`,
    }
  }

  return {
    ...offer,
    onSale: true,
    days: chosen.days,
    price: chosen.price,
    priceLabel: chosen.priceLabel,
    durationLabel: chosen.durationLabel,
    // A term under a campaign carries both prices, so a receipt can print the
    // struck-through base and the saving without asking anything else.
    basePrice: chosen.basePrice ?? chosen.price,
    basePriceLabel: chosen.basePriceLabel ?? chosen.priceLabel,
    saving: chosen.saving || 0,
    savingLabel: chosen.savingLabel || '',
    hasDiscount: Boolean(chosen.hasDiscount),
    promotionTitle: chosen.promotionTitle || '',
    endsLabel: chosen.endsLabel || '',
    endsAtLabel: chosen.endsAtLabel || '',
  }
}
