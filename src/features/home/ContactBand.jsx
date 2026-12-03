import { Link } from 'react-router-dom'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import Reveal from './Reveal.jsx'

// ── The closing band: one obsidian strip with two ways out ──────────────────
//
// The last block of the front page before the footer. It exists for the visitor
// who scrolled the whole shop and did not find the thing: a Telegram handle and
// the questions page are the two doors that actually answer a person, and both
// are real destinations (siteTexts → `site.telegramUrl`, route `/faq`).
//
// It is a BLOCK of the home page (key `cta` in `homepageBlocks`), so the owner
// can hide it in the panel, move it above the benefits or change nothing at
// all. Its words are `home.cta.*` site texts.
//
// COMPACT BY CONTRACT: ~110px on a phone, ~95px on a desk screen — the heading
// is 16–19px, not a poster, and the two buttons share one row until the screen
// is genuinely too narrow.
export default function ContactBand({ className = '' }) {
  const { t } = useSiteTexts()
  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  return (
    <section
      aria-labelledby="home-cta-title"
      className={`border-t border-line-dark bg-dark pb-8 pt-7 text-white sm:pb-9 sm:pt-8 ${className}`}
    >
      <Container>
        <Reveal className="flex flex-col gap-3.5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <Eyebrow tone="dark" rule>
              {t('home.cta.kicker', 'Зв’язок з нами')}
            </Eyebrow>

            <h2
              id="home-cta-title"
              className="mt-1.5 font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] text-white sm:text-[1.2rem]"
            >
              {t('home.cta.title', 'Не знайшли потрібне?')}
            </h2>

            <p className="mt-1 max-w-lg font-sans text-[12px] leading-snug text-pewter sm:text-[12.5px]">
              {t(
                'home.cta.text',
                'Напишіть у Telegram — підберемо техніку під ваш бюджет і відповімо на всі питання.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex min-h-10 items-center gap-2 rounded-lg bg-gold px-3.5 py-2.5 font-sans text-[11.5px] font-extrabold text-dark transition-all duration-200 hover:brightness-105 active:scale-[0.98] sm:text-xs"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
              {t('home.cta.telegram', 'Написати в Telegram')}
            </a>

            <Link
              to="/faq"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line-dark px-3.5 py-2.5 font-sans text-[11.5px] font-bold text-white transition-colors duration-200 hover:border-gold/50 hover:text-gold sm:text-xs"
            >
              {t('home.cta.faq', 'Часті питання')}
            </Link>
          </div>
        </Reveal>
      </Container>
    </section>
  )
}
