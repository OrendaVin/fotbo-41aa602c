import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// ── The ad place on the first screen ───────────────────────────────────────
// The right column of the banner is a SELLABLE place, not decoration: a dark
// panel with a gold keyline, the «РЕКЛАМА» label, one headline and one gold
// button that opens the marketplace's own advertising door
// (`/advertising/product-banner` — the Тов-баннер order form, the only public
// advertising page the site has; nothing is invented here).
//
// WHAT THE CARD PROMISES IS WHAT THE PAGE BEHIND IT SELLS. That form sells one
// place — a strip on the listing pages, 1200 × 200 on a desk screen and
// 600 × 300 on a phone — priced per term from the offer the server answers
// (`promotionTariffs`: 1 day, 2 days, 3 days … up to 30). So the card talks
// about a banner NEXT TO THE GOODS, and never about «на головній»: the front
// page's own strips are a different product, ordered from the cabinet. A card
// that oversells the door behind it is worse than no card at all.
//
// WHY IT REPLACED THE PICTURE. The drawn stage (two phones, a parcel, two orbit
// rings) was ornament: it cost a screen of markup and sold nothing. A paid place
// earns the page its keep and tells the visitor, in one line, that advertising
// on MARKET exists — without a second advert of our own.
//
// THE SHAPE IS THE HERO'S SHAPE. On a desk screen the card fills the height of
// the words beside it (`h-full`), so the band keeps one clean baseline; on a
// phone it stacks under the two buttons at full width. `min-w-0` + `w-full`
// everywhere, and no fixed pixel width, so the card can never push the page
// sideways at 320px.
//
// The words come from «Тексти сайту» (`home.adCard.*`), so the owner can
// rewrite the offer without a developer — a fallback is written here as well,
// because a label that disappears when a key is missing is worse than a default.
export default function HeroAdCard({ className = '' }) {
  const { t } = useSiteTexts()

  return (
    <aside
      aria-label={t('home.adCard.aria', 'Реклама на MARKET')}
      className={`relative flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-gold/45 bg-graphite p-2.5 sm:p-3.5 ${className}`}
    >
      {/* One warm pool of light behind the gold keyline — clipped by the frame,
          so it can never touch the page's edges. */}
      <span
        aria-hidden="true"
        className="light-bloom light-bloom--warm pointer-events-none -right-10 -top-14 h-32 w-32"
      />

      <div className="relative min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex shrink-0 items-center gap-1 rounded border border-gold/45 bg-gold/10 px-1.5 py-[3px] font-sans text-[9px] font-bold uppercase leading-none tracking-[0.16em] text-champagne">
            <span aria-hidden="true">✦</span>
            {t('home.adCard.label', 'Реклама')}
          </span>

          <span className="min-w-0 truncate font-sans text-[9.5px] font-semibold uppercase leading-none tracking-[0.1em] text-pewter">
            {t('home.adCard.place', 'строк — від 1 дня')}
          </span>
        </div>

        <p className="mt-2 text-balance font-display text-[13px] font-extrabold uppercase leading-[1.15] tracking-[-0.01em] text-white sm:text-[14.5px]">
          {t('home.adCard.title', 'Ваш банер на сторінках оголошень')}
        </p>

        <p className="mt-1 hidden font-sans text-[11.5px] leading-snug text-pewter sm:block">
          {t(
            'home.adCard.text',
            'Показуйте пропозицію тим, хто вже обрав схожий товар. Макет і посилання — ваші, показ вмикається після оплати.'
          )}
        </p>
      </div>

      <Link
        to="/advertising/product-banner"
        className="group relative mt-2.5 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-gold px-3 py-2 font-sans text-[11px] font-extrabold uppercase tracking-[0.06em] text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.99] sm:mt-3 sm:w-auto sm:self-start"
      >
        <span className="min-w-0 text-center leading-tight">
          {t('home.adCard.cta', 'Розмістити рекламу')}
        </span>
        <span
          aria-hidden="true"
          className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
        >
          →
        </span>
      </Link>
    </aside>
  )
}
