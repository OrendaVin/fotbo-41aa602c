import { Link } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { postListingPath } from '../../lib/listingEntry.js'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import Reveal from './Reveal.jsx'

// ── The invitation for sellers ──────────────────────────────────────────────
// The one block on the page that speaks to a seller instead of a buyer. It is a
// white ledger sheet with the gold rule down its left edge — the same sheet the
// invoice and the tariff pages are built from — so the promise «подати
// оголошення» reads as part of the same document, not as an advertisement.
//
// Two ways out: publish right away, or open the price list. The second link is
// deliberate — a seller who is about to publish wants to know what a second
// listing costs before the third one is refused.
//
// «Подати оголошення» goes through `postListingPath()` like every other such
// button on the site: a guest is taken to sign in first, a shop with an
// approved application lands straight in the composer, and one still waiting
// for approval sees its own status page. A hardcoded /seller/register would
// send a working seller back to registration.
//
// With the marketplace switched off in the panel there is nowhere to publish,
// so the sheet stays home.
export default function PromoBanner({ sellerEnabled = true, title = '' }) {
  const { t } = useSiteTexts()
  const { user, seller } = useAuth()

  if (!sellerEnabled) return null

  return (
    <section className="bg-bg pb-6 sm:pb-7">
      <Container>
        <Reveal className="ledger-panel flex flex-col gap-3 border-l-[3px] border-l-gold px-3.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-5 sm:px-5 sm:py-4">
          <div className="min-w-0">
            <Eyebrow tone="paper" rule>
              {t('home.promo.kicker', 'Твоя вигода')}
            </Eyebrow>

            <h2 className="mt-1.5 font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] text-text sm:text-[1.15rem]">
              {title ? (
                title
              ) : (
                <>
                  {t('home.promo.titleA', 'Є що продати?')}{' '}
                  <span className="text-primary">
                    {t('home.promo.titleB', 'Почніть прямо зараз.')}
                  </span>
                </>
              )}
            </h2>

            <p className="mt-1 max-w-lg font-sans text-[12px] leading-snug text-text-muted sm:text-[12.5px]">
              {t(
                'home.promo.text',
                'Розмістіть оголошення й знайдіть покупця — фото, ціна, кілька рядків опису. Перші оголошення безкоштовні.'
              )}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <Link
                to={postListingPath({ user, seller })}
                className="group inline-flex items-center gap-1.5 rounded-lg bg-gold px-3 py-2 font-sans text-[11.5px] font-extrabold text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.98]"
              >
                {t('home.promo.cta', 'Подати оголошення')}
                <span
                  aria-hidden
                  className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>

              <Link
                to="/tariffs"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 font-sans text-[11.5px] font-bold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
              >
                {t('home.promo.tariffs', 'Тарифи та просування')}
              </Link>
            </div>
          </div>

          {/* The brass seal — the brand monogram in a lit obsidian disc. */}
          <div
            aria-hidden
            className="relative hidden h-20 w-20 shrink-0 place-items-center rounded-full border border-line-dark bg-dark shadow-[0_14px_30px_-20px_rgba(11,12,14,0.9)] sm:grid lg:h-24 lg:w-24"
          >
            <span className="font-display text-2xl font-extrabold leading-none text-gold lg:text-3xl">
              M
            </span>
            <span className="sparkle-pulse absolute -right-0.5 -top-0.5 text-sm text-gold">✦</span>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}
