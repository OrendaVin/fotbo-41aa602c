import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// The assistant of the site: a small robot docked in the bottom-right corner.
//
// It used to be a big waving figure that sat on top of whatever was under it —
// prices, "Купити" buttons, the footer contacts. Now it is a 40px dock button
// on a phone (48px from `sm` up) that opens a short card ON REQUEST only, so
// the corner of the page is free for the content the visitor is reading:
//
//   · it never covers the footer — as soon as the contacts and the sitemap
//     scroll in, the dock steps aside;
//   · on a phone it also steps aside while the visitor scrolls DOWN the list —
//     the dock returns the moment they scroll back up or reach the top, so a
//     card, a price or a "Купити" row is never read through a floating button;
//   · it stays out of the checkout and the payment pages, where the total and
//     the "Оплатити" button are the only things that matter;
//   · it keeps clear of the phone's home bar, the fixed tab bar and the notch
//     (env(safe-area-inset-*), see .assistant-dock in src/index.css);
//   · on a wide screen it lives in the empty gutter beside the content
//     column, so it cannot overlap the page at all.
//
// The robot art is inline SVG — no image, no dependency — and every label is
// editable from the panel ("Тексти сайту" → assistant.*).
function RobotGlyph({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* antenna */}
      <path
        d="M16 3.9v3.1"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="16" cy="2.8" r="1.9" className="fill-brass-light" />
      {/* head */}
      <rect
        x="4.7"
        y="6.9"
        width="22.6"
        height="17.4"
        rx="8.7"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      {/* eyes */}
      <circle cx="11.9" cy="14.3" r="1.7" fill="currentColor" />
      <circle cx="20.1" cy="14.3" r="1.7" fill="currentColor" />
      {/* smile */}
      <path
        d="M12.5 19.1c2 2.1 5 2.1 7 0"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  )
}

function CloseGlyph({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12" />
      <path d="M18 6L6 18" />
    </svg>
  )
}

function TelegramGlyph({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M21.9 4.3l-3 14.2c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L7.2 13.3l-4.5-1.4c-1-.3-1-1 .2-1.5l17.6-6.8c.8-.3 1.5.2 1.4 1.7z" />
    </svg>
  )
}

// Pages where the corner must stay empty: the visitor is entering card details
// or confirming a payment, and a floating button next to the amount is noise.
const QUIET_ROUTES = ['/checkout', '/payment']

export default function RobotGreeter() {
  const { t } = useSiteTexts()
  const { pathname } = useLocation()

  const [mounted, setMounted] = useState(false) // fades in after the page settles
  const [open, setOpen] = useState(false)
  const [overFooter, setOverFooter] = useState(false)
  const [greeted, setGreeted] = useState(false) // the "new" dot is shown once
  const [aboveTabBar, setAboveTabBar] = useState(false) // phone: the tab bar owns the bottom edge
  const [dodging, setDodging] = useState(false) // phone: out of the way while reading down
  const dockRef = useRef(null)

  // Below `md` the fixed tab bar (src/components/layout/MobileTabBar.jsx) sits
  // on the bottom edge, and the dock would land on its last cell. The offset is
  // measured from a media query instead of written as CSS so this one file
  // decides where the robot stands — `.assistant-dock` keeps its desktop spot.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined
    const query = window.matchMedia('(max-width: 767px)')
    const sync = () => setAboveTabBar(query.matches)
    sync()
    if (query.addEventListener) query.addEventListener('change', sync)
    else if (query.addListener) query.addListener(sync)
    return () => {
      if (query.removeEventListener) query.removeEventListener('change', sync)
      else if (query.removeListener) query.removeListener(sync)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 900)
    return () => clearTimeout(timer)
  }, [])

  // On a phone the dock still floats over a column of cards, so it steps aside
  // while the visitor reads DOWN the page and returns the moment they scroll
  // back up (or stop at the top). The card follows the same rule: a bubble
  // hanging over a price while the page slides past it is the exact thing this
  // component was rebuilt to stop doing.
  useEffect(() => {
    if (!aboveTabBar || typeof window === 'undefined') {
      setDodging(false)
      return undefined
    }
    let lastY = window.scrollY
    let down = false

    const onScroll = () => {
      const y = window.scrollY

      if (y > lastY + 4) {
        if (y > 200) down = true
      } else if (y < lastY - 4) {
        down = false
      }
      // Coming back to the first screen always brings it back — a dock that
      // stays hidden where it is most useful would be a missing feature.
      if (y <= 200) down = false

      lastY = y
      setDodging(down)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [aboveTabBar])

  // The footer holds the phone number, the Telegram handle and the sitemap.
  // The dock moves out of the way while any of it is on screen.
  useEffect(() => {
    const footer = document.querySelector('footer')
    if (!footer || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      ([entry]) => setOverFooter(entry.isIntersecting),
      { threshold: 0, rootMargin: '0px 0px -64px 0px' }
    )
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

  // A new page starts closed: the card must never follow the visitor around.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Click outside, tap outside on a phone, or Escape closes the card.
  useEffect(() => {
    if (!open) return
    const onDown = (event) => {
      if (dockRef.current && !dockRef.current.contains(event.target)) setOpen(false)
    }
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('touchstart', onDown, { passive: true })
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('touchstart', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const quiet = QUIET_ROUTES.some((route) => pathname.startsWith(route))
  const hidden = !mounted || overFooter || quiet || dodging

  // A hidden dock must not keep an orphan card open in the corner.
  useEffect(() => {
    if (hidden) setOpen(false)
  }, [hidden])

  const brand = String(t('brand.name', 'Market') || 'Market')
  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  return (
    <div
      ref={dockRef}
      aria-hidden={hidden || undefined}
      style={aboveTabBar ? { bottom: 'calc(4.5rem + env(safe-area-inset-bottom, 0px))' } : undefined}
      className={`assistant-dock flex flex-col items-end gap-2 transition-all duration-300 ease-out ${
        hidden
          ? 'pointer-events-none translate-y-4 opacity-0'
          : 'pointer-events-auto translate-y-0 opacity-100'
      }`}
    >
      {/* ── The card — only on request ── */}
      {open && (
        <div
          id="assistant-bubble"
          role="dialog"
          aria-label={`${t('assistant.title', 'Помічник')} ${brand}`}
          className="assistant-pop w-[min(19.5rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-[0_24px_54px_-26px_rgba(20,24,29,0.55)]"
        >
          <div className="flex items-start gap-3 border-b border-line px-4 py-3">
            <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-dark text-brass-light">
              <RobotGlyph size={22} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-sm font-extrabold leading-tight text-text">
                {t('assistant.title', 'Помічник')} {brand}
              </p>
              <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">
                {t('assistant.status', 'Відповідаємо в Telegram, Пн–Нд 9:00–16:00')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t('assistant.close', 'Закрити')}
              className="-mr-1 -mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-text-muted transition-colors duration-150 hover:bg-bg hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <CloseGlyph />
            </button>
          </div>

          <div className="px-4 py-3.5">
            <p className="font-sans text-[13px] leading-relaxed text-text-muted">
              {t(
                'assistant.text',
                'Підкажу, як замовити, оплатити й отримати посилку, та допоможу з вибором боксу чи палети.'
              )}
            </p>

            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
            >
              <TelegramGlyph />
              {t('assistant.cta', 'Написати в Telegram')}
            </a>

            <Link
              to="/faq"
              onClick={() => setOpen(false)}
              className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-xl px-3 py-2 font-sans text-[12px] font-semibold text-text-muted transition-colors duration-150 hover:text-primary"
            >
              {t('assistant.faq', 'Часті питання та доставка')}
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      )}

      {/* ── The dock button — small, cornered, always reachable ── */}
      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value)
          setGreeted(true)
        }}
        aria-expanded={open}
        aria-controls="assistant-bubble"
        tabIndex={hidden ? -1 : undefined}
        aria-label={
          open
            ? t('assistant.close', 'Закрити помічника')
            : t('assistant.open', 'Допомога та контакти')
        }
        className="group relative grid h-10 w-10 place-items-center rounded-full border border-brass-light/45 bg-dark text-brass-light shadow-[0_12px_26px_-12px_rgba(11,14,18,0.85)] transition-all duration-200 hover:scale-[1.06] hover:border-brass-light active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass-light sm:h-12 sm:w-12"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_32%_22%,rgba(201,164,92,0.35),transparent_68%)]"
        />
        {open ? (
          <CloseGlyph size={16} />
        ) : (
          <span className="assistant-bob relative">
            <RobotGlyph size={22} />
          </span>
        )}
        {!open && !greeted && (
          <span
            aria-hidden="true"
            className="absolute right-0 top-0 h-2.5 w-2.5 rounded-full bg-brass-light ring-2 ring-dark"
          />
        )}
      </button>
    </div>
  )
}
