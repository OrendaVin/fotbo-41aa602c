import useActiveBanners from '../../hooks/useActiveBanners.js'
import BannerSlot from './BannerSlot.jsx'

// The wide advertising strip that sits above the footer, spanning the same
// content column as the rest of the page. Renders nothing when the owner has
// no active bottom banner, so the page never shows an empty frame.
//
// It draws the `bottom` slot on EVERY page, the front page included: the white
// «Реклама» card above the footer is the advertiser's one place on the site,
// and the home page keeps its own closing band (the contact block) untouched.
export default function BottomBanner() {
  const { groups } = useActiveBanners()
  const banners = groups.bottom

  if (!banners.length) return null

  return (
    <section aria-label="Реклама" className="bg-bg">
      {/* The strip sits on the same `.page-col` as the header, the page and the
          footer — a wider column here would step 80px out past every other
          block on a desktop screen. */}
      <div className="page-col pb-8 sm:pb-10">
        <div className="space-y-4">
          {banners.map((banner) => (
            <BannerSlot key={banner.id} banner={banner} variant="strip" />
          ))}
        </div>
      </div>
    </section>
  )
}
