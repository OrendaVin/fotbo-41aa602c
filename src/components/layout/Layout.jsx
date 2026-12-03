import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Header from './Header.jsx'
import Footer from './Footer.jsx'
import MobileTabBar from './MobileTabBar.jsx'
import SideBanners from '../ads/SideBanners.jsx'
import BottomBanner from '../ads/BottomBanner.jsx'
import RobotGreeter from '../ui/RobotGreeter.jsx'
import { scrollToTop } from '../../lib/scroll.js'

// The site shell, wrapped around every public route by src/app/router.jsx.
// It places the active page with <Outlet />, so `children` are ignored — the
// console.error exists because React treats that misuse as legal and the page
// would otherwise just go silently blank.
export default function Layout({ children }) {
  const { pathname } = useLocation()

  useEffect(() => {
    scrollToTop('auto')
  }, [pathname])

  if (children) {
    console.error('[FOTBO_CONTRACT] A page rendered <Layout>. router.jsx already wraps every route in it.')
  }

  // .site-shell pins the width of the shell and the page column clips its own
  // sideways overflow, so a single wide child (a long word, a media file, an
  // over-wide grid) can no longer stretch the page past the screen and give a
  // phone a sideways scroll. See src/index.css.
  //
  // Below `md` the shell also reserves the height of the fixed mobile tab bar
  // (plus the phone's home-bar inset) — the bar then floats over empty space
  // instead of over the last line of the page and the footer contacts.
  return (
    <div className="site-shell flex min-h-screen w-full min-h-dvh flex-col bg-bg pb-[calc(3.5rem_+_env(safe-area-inset-bottom,0px))] text-text md:pb-0">
      {/* Keyboard visitors land on the header's menu before they reach the
          page — one Tab press now skips the whole navigation instead. The link
          waits above the viewport and slides in only while it holds focus. */}
      <a
        href="#main"
        className="fixed left-3 top-3 z-[60] -translate-y-24 rounded-lg bg-primary px-4 py-2 font-sans text-sm font-bold text-white shadow-lg shadow-black/20 transition-transform duration-200 focus:translate-y-0"
      >
        Перейти до вмісту
      </a>
      <Header />
      {/* Advertising rails in the page gutters — fixed, and only shown on
          screens wide enough that they cannot touch the content column. */}
      <SideBanners />
      <main id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-x-clip outline-none">
        <Outlet />
      </main>
      {/* Wide advertising strip above the footer */}
      <BottomBanner />
      <Footer />
      <MobileTabBar />
      <RobotGreeter />
    </div>
  )
}
