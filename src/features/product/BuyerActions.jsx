import { Link } from 'react-router-dom'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { contactHint, contactOf } from '../../lib/sellerContact.js'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import ContactSellerButton from './ContactSellerButton.jsx'
import PhoneReveal from './PhoneReveal.jsx'

// ── Contact with the seller of THIS listing ────────────────────────────────
//
// The block that answers the buyer's first question on a listing page: «а як із
// вами звʼязатися?». Two actions, one place:
//
//   • «Написати продавцю» — opens the site's internal chat bound to this exact
//     ad (the thread is created once and reused, see ContactSellerButton), so
//     the buyer lands INSIDE the conversation instead of back on the page;
//   • «Показати телефон» — only when the seller allowed it.
//
// Everything is decided by `contactOf()` — the same rules the server applies
// (src/lib/chatIdentity.js), so the page can never offer a channel the server
// would refuse. A seller without a number, or one who hid it, keeps the chat:
// the block never becomes a dead end.
//
// Composition follows the system: one hairline panel on the warm page, a bronze
// micro-caps eyebrow, the design's own two button heights. No nested cards.
//
// Shown on listings published by a shop (`seller` exists). The site's own
// catalog rows keep their ordinary cart flow — there is no stranger to write to.

export default function BuyerActions({ seller, listing = null }) {
  // Shops and the chat are two separate switches in the panel: with shops off
  // this block is not drawn at all; with only the chat off the phone stays.
  const { sellerFeaturesEnabled, chatEnabled } = useAuthSettings()

  if (!sellerFeaturesEnabled || !seller) return null

  const contact = contactOf({ listing, seller })
  // Nothing to offer — a shop with the chat switched off and no number the
  // seller allows to show. An empty panel would be a dead end, so: no panel.
  if (!contact.chat && !contact.revealable) return null

  const hint = contactHint({
    revealable: contact.revealable,
    chat: chatEnabled && contact.chat,
  })

  return (
    <section
      aria-label="Звʼязок із продавцем"
      className="mt-4 rounded-xl border border-line bg-surface p-3.5 sm:p-4"
    >
      <Eyebrow>Звʼязок із продавцем</Eyebrow>

      <p className="mt-1.5 font-sans text-[12.5px] leading-snug text-text-muted">
        Оголошення продавця{' '}
        {contact.sellerSlug ? (
          <Link
            to={`/seller/${contact.sellerSlug}`}
            className="font-semibold text-text underline-offset-2 transition-colors hover:text-primary hover:underline"
          >
            {contact.sellerName}
          </Link>
        ) : (
          <span className="font-semibold text-text">{contact.sellerName}</span>
        )}
        . Ціну, доставку й оплату узгоджуйте з ним напряму.
      </p>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        {chatEnabled && contact.chat && (
          <ContactSellerButton
            listingId={contact.listingId}
            sellerId={contact.sellerId}
            size="lg"
            variant="primary"
            className="sm:flex-1"
          />
        )}
        <PhoneReveal
          phone={contact.phone}
          telHref={contact.telHref}
          size="lg"
          className="sm:shrink-0"
        />
      </div>

      {hint && (
        <p className="mt-2.5 font-sans text-[11px] leading-snug text-text-muted">
          {hint}
        </p>
      )}
    </section>
  )
}
