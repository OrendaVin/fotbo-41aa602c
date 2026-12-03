import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import FaqItem from './FaqItem.jsx'

// Short FAQ block on the home page: the four first questions from the `faq`
// collection plus a link to the full «Часті питання» page. Same records and the
// same accordion as the page, so the owner edits one place only.
//
// COMPACT: the head is one line of micro-caps + a 16px name + one quiet line
// (no 40px poster and no `py-24`), and from `lg` the four questions sit in two
// columns instead of four full-width rows. The block therefore closes the page
// in ~180px on a desk screen and ~260px on a phone, rather than a full screen.
export default function FaqTeaser({ items: feedItems = null, limit = 0, title = '', className = '' }) {
  const { t } = useSiteTexts()
  const [ownItems, setOwnItems] = useState([])
  const [openId, setOpenId] = useState(null)

  // The page that already holds the questions hands them in (they come with the
  // front page's single feed read); a page without them reads the collection
  // itself, exactly as before. One accordion, one set of records either way.
  const provided = Array.isArray(feedItems) ? feedItems : null
  const max = Number(limit) > 0 ? Number(limit) : 4

  useEffect(() => {
    if (provided) return undefined

    let alive = true

    list('faq')
      .then((data) => {
        if (!alive) return
        const published = (Array.isArray(data) ? data : [])
          .filter((item) => item && item.published !== false)
          .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0))
        setOwnItems(published)
      })
      .catch(() => {})

    return () => {
      alive = false
    }
  }, [provided])

  const items = (provided || ownItems).slice(0, max)

  if (items.length === 0) return null

  return (
    <section
      id="faq"
      aria-labelledby="faq-teaser-title"
      className={`scroll-mt-20 border-t border-line bg-bg pb-6 pt-4 sm:pb-7 sm:pt-5 ${className}`}
    >
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5">
          <div className="min-w-0">
            <Eyebrow tone="paper" rule>
              {t('faq.teaserBadge', 'Питання та відповіді')}
            </Eyebrow>

            <h2
              id="faq-teaser-title"
              className="mt-1 font-display text-[1rem] font-extrabold uppercase leading-tight tracking-[-0.015em] text-text sm:text-[1.12rem] lg:text-[1.25rem]"
            >
              {title || t('faq.teaserTitle', 'Часті питання')}
            </h2>

            <p className="mt-1 max-w-lg font-sans text-[11.5px] leading-snug text-text-muted sm:text-[12px]">
              {t(
                'faq.teaserText',
                'Коротко про замовлення, доставку, оплату та повернення. Повний перелік — на окремій сторінці.'
              )}
            </p>
          </div>

          <Link
            to="/faq"
            className="group inline-flex items-center gap-1.5 pb-0.5 font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-primary transition-colors duration-200 hover:text-text"
          >
            {t('faq.teaserLink', 'Усі питання')}
            <span
              aria-hidden="true"
              className="text-sm leading-none transition-transform duration-200 group-hover:translate-x-0.5"
            >
              →
            </span>
          </Link>
        </div>

        <div className="mt-3 grid items-start gap-1.5 lg:grid-cols-2 lg:gap-2">
          {items.map((item, index) => (
            <FaqItem
              key={item.id}
              item={item}
              index={index}
              open={openId === item.id}
              onToggle={() => setOpenId(openId === item.id ? null : item.id)}
            />
          ))}
        </div>
      </Container>
    </section>
  )
}
