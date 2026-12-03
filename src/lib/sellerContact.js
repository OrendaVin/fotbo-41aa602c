// ── The contact facts of ONE listing, in one place ─────────────────────────
//
// A listing page has to answer exactly three questions, and every screen that
// offers «Написати продавцю» asks them the same way:
//
//   1. may the buyer write to the seller?  → the site's own chat (always, unless
//      the seller switched messaging off for this ad AND left a phone to call);
//   2. may the buyer see the phone?        → only when the seller allowed it;
//   3. where does the thread open?         → /messages/<conversation id>.
//
// The RULES are NOT repeated here. They live in `chatIdentity.js` — the module
// the server imports too — so the browser and the server can never disagree
// about who may be reached (`phoneOf`, `canRevealPhone`, `siteMessagesAllowed`).
// This file only turns those rules into what a component needs to draw: a name,
// a safe `tel:` link, one honest hint line.
//
// Pure functions only: no React, no DOM, no fetch.

import {
  PLATFORM_CHAT_NAME,
  canRevealPhone,
  phoneOf,
  siteMessagesAllowed,
} from './chatIdentity.js'

/**
 * Everything the contact block needs, resolved once.
 *
 * `listingId` is the value the server resolves the seller from — a browser may
 * name a listing, never decide who owns it (see server.js, POST
 * /api/chat/conversations), which is also why a thread can never be opened
 * against the wrong shop from here.
 */
export function contactOf({ listing, seller } = {}) {
  // A hidden or absent number is simply not offered — but it never removes the
  // chat: a seller who left no phone stays reachable in messages.
  const revealable = canRevealPhone({ listing, seller })
  const phone = revealable ? phoneOf({ listing, seller }) : ''
  const name = String(seller?.name || PLATFORM_CHAT_NAME).trim()

  return {
    listingId: String(listing?.id || ''),
    listingTitle: String(listing?.name || listing?.title || ''),
    sellerId: String(seller?.id || ''),
    sellerName: name,
    sellerSlug: String(seller?.slug || ''),
    phone,
    revealable: Boolean(phone),
    // `tel:` with spaces and dashes stripped — a dialler must not receive them.
    telHref: phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : '',
    chat: siteMessagesAllowed({ listing, seller }),
  }
}

/** The address of one open thread — the single spelling used by every caller. */
export const chatPath = (conversation) => `/messages/${String(conversation?.id || '')}`

/**
 * The one line under the contact buttons.
 *
 * It says what the buyer can expect, and never apologises for a channel that is
 * there: a seller without a phone still gets the chat, and a seller who hid the
 * number is not described as unreachable.
 */
export function contactHint({ revealable, chat } = {}) {
  if (revealable && chat) {
    return 'Номер відкривається після натискання — так оголошення не збирають автоматичні парсери. Чат працює тут, на сайті: домовляйтеся в ньому.'
  }
  if (chat) {
    return 'Продавець не показав номер телефону — напишіть у чат: відповідь прийде сюди, на сайт, і переписка збережеться у вашому кабінеті.'
  }
  if (revealable) {
    return 'Чат зараз недоступний — зателефонуйте продавцю за номером вище.'
  }
  return ''
}

export default { contactOf, chatPath, contactHint }
