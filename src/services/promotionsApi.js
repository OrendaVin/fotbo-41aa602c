// Promotion client — everything the promotion interface needs.
//
// The seller endpoints are declared once, in sellersApi.js, because the seller
// cabinet uses them too. This module re-exports them under the name the
// promotion screens import, so there is never a second copy of a URL to keep in
// sync. Everything is guarded by the visitor session on the server: a seller can
// only promote their own listing, and only once it is published.
//
// The prices of the two paid tiers (VIP and ТОП) and the top-up bonus are site
// settings, so they live in settingsApi.js next to the other switches — and are
// re-exported here, because a promotion screen should not have to know that.

export { promoteListing, listMyPromotions, cancelPromotion } from './sellersApi.js'

export { getPromotionSettings, savePromotionSettings } from './settingsApi.js'

// Buying a tier is a payment, so it lives with the wallet: the balance pays
// first and a card transfer is opened only when the balance is short.
export { payTierPromotion } from './walletApi.js'
