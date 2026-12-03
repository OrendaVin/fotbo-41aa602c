import { Fragment, useMemo } from 'react'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { normalizeHomeBlocks } from '../../lib/homeBlocks.js'
import useHomeFeed from './useHomeFeed.js'
import HERO_DEFAULTS from './heroDefaults.js'
import HeroPanel from './HeroPanel.jsx'
import AdSlot from './AdSlot.jsx'
import PopularCategories from './PopularCategories.jsx'
import QuickActions from './QuickActions.jsx'
import NewListings from './NewListings.jsx'
import PromotedRow from './PromotedRow.jsx'
import HowItWorks from './HowItWorks.jsx'
import PromoBanner from './PromoBanner.jsx'
import TopSellersStrip from '../sellers/TopSellersStrip.jsx'
import FaqTeaser from '../faq/FaqTeaser.jsx'
import BenefitsBlock from '../../components/sections/BenefitsBlock.jsx'
import ContactBand from './ContactBand.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'

// ── The front page, composed from blocks ────────────────────────────────────
//
// The page is NOT a fixed sketch any more. It is an ordered list of named
// blocks (`homepageBlocks` in db.json, edited in the owner's panel), and this
// file is the composer: it asks the feed for the blocks, keeps the visible
// ones in the owner's order and hands each of them the data it owns.
//
//   1  hero           obsidian  banner: headline, two CTAs + the ad place (sell your banner)
//   2  adSlotTop      paper     a PAID banner place — drawn only while it is paid for
//   3  categories     paper     18 tiles with the shop's own counters + subcategory chips
//   4  quickActions   obsidian  sell · buy · rent · exchange · give away · find work
//   5  newListings    paper     the VIP pool's remainder, freshest first + «Усі оголошення»
//   6  promoted       paper     VIP only: a bought, RUNNING VIP window or an honest
//                               «no VIP yet» panel. ТОП never lands here.
//   7  howItWorks     obsidian  four steps from first visit to a deal
//   8  sellerCta      paper     the invitation for a seller + the price list
//   9  adSlotMid      paper     the second paid place
//  10  sellers        paper     the shops leaderboard
//  11  faq            paper     six questions, one accordion
//  12  benefits       paper     six reasons to use the marketplace
//  13  cta            obsidian  the closing band: «Не знайшли потрібне?» + Telegram
//
// WHY THIS ORDER. A buyer reads top to bottom: «що тут є» → «мені треба ось
// це» → «я теж можу подати» → «як це працює» → «покажіть усе». Categories sit
// one glance under the banner (never a screen away), the fresh listings come
// before any long list, and every paid place holds ONE banner so a free front
// page cannot fill up with advertising. Every block can be hidden, moved,
// resized or renamed in the panel — nothing below is hardcoded as "always on".
//
// ONE READ FOR THE WHOLE PAGE. `useHomeFeed()` is memoised at module level, so
// the banner, the tiles, both listing strips, the paid places, the shops and
// the questions all come from a single `/api/home` answer. A section that is
// given its rows makes no request of its own — the page is one round trip on a
// phone, not eight.
//
// NOTHING HERE IS A PLACEHOLDER. No block draws invented listings: the tiles
// count what is published, the strips show what the server returned, the
// recommended row shows what was actually bought and is still running, and a
// paid place with no live banner draws nothing at all. The full catalogue is
// one tap away («Усі оголошення» in both strips, the header search and the menu
// point at /catalog) — the front page does not repeat it card for card.

/**
 * One block + the page's data → the element that draws it.
 *
 * Pure and exported on purpose: the composition can then be rendered on its own,
 * against a real `/api/home` payload, without mounting the page and without a
 * browser (`node scripts/home-compose-check.mjs`). A block that asks for a prop
 * nobody passes is caught there instead of on the owner's phone.
 *
 * `ctx` carries everything the page read once:
 *   { feed, hero, sellerEnabled }
 */
export function homeBlockElement(block, ctx = {}) {
  const { feed = null, hero = HERO_DEFAULTS, sellerEnabled = true } = ctx

  // ── The owner's two numbers, applied the same way to every block ──────────
  // `title` is the heading typed in the panel («Категорії головної» /
  // «Блоки головної»); an empty one means "use the built-in heading", so a row
  // the owner never touched reads exactly as it did before. `itemsLimit` is the
  // ceiling of what the block may draw — 0 means the block has no list of its
  // own (the banner, the closing band) and nothing is cut.
  //
  // Both come from `homepageBlocks`, never from this file: a number written here
  // would be a switch the owner cannot reach without a programmer.
  const heading = block.title || ''
  const cap = Number(block.itemsLimit) > 0 ? Number(block.itemsLimit) : 0
  const slice = (rows) => (Array.isArray(rows) && cap > 0 ? rows.slice(0, cap) : rows)

  switch (block.key) {
    case 'hero':
      return <HeroPanel hero={hero} />

    case 'adSlotTop':
      // No `banner` prop: the two paid places of the front page read the SAME
      // public resolution every other page reads (`GET /api/public/banners`),
      // so a banner that is not published, not paid for, sold for another page
      // or outside its window cannot reach the first screen. The front page
      // already makes that one request for its bottom place, and the answer is
      // shared — passing the feed's copy instead would be a second verdict.
      return <AdSlot slotKey={block.settings.slotKey || 'home_top'} />

    case 'categories':
      // The feed already cut the tiles to this block's ceiling; passing the limit
      // again keeps the promise when the page draws the built-in taxonomy
      // instead (server silent) — one number, both paths.
      return (
        <PopularCategories
          tiles={feed?.categories?.tiles || null}
          limit={block.itemsLimit}
          title={heading}
        />
      )

    case 'quickActions':
      return <QuickActions actions={slice(feed?.quickActions || null)} title={heading} />

    case 'newListings':
      // No `items` prop: the strip reads the same feed as the page, so a visitor
      // can never see two different "newest listings".
      return <NewListings feed={feed} block={block} limit={block.itemsLimit} />

    case 'promoted':
      return <PromotedRow feed={feed} block={block} limit={block.itemsLimit} />

    case 'howItWorks':
      return <HowItWorks block={block} limit={block.itemsLimit} title={heading} />

    case 'sellerCta':
      return <PromoBanner sellerEnabled={sellerEnabled} title={heading} />

    case 'adSlotMid':
      // The same rule, the second paid place (see `adSlotTop`).
      return <AdSlot slotKey={block.settings.slotKey || 'home_mid'} />

    case 'sellers':
      return (
        <TopSellersStrip sellers={feed?.sellers || []} limit={block.itemsLimit} title={heading} />
      )

    case 'faq':
      return (
        <FaqTeaser items={feed ? feed.faq : null} limit={block.itemsLimit} title={heading} />
      )

    case 'benefits':
      return <BenefitsBlock limit={block.itemsLimit} title={heading} />

    case 'cta':
      return <ContactBand />

    default:
      return null
  }
}

export default function HomePage() {
  const { sellerFeaturesEnabled } = useAuthSettings()
  const { feed } = useHomeFeed()

  // The owner's skeleton, with the built-in defaults filled in for anything the
  // collection does not carry yet — a half-written row can never leave a hole
  // in the page, and an unknown key is simply not drawn.
  const blocks = useMemo(() => normalizeHomeBlocks(feed?.blocks || []), [feed])

  const hero = feed?.hero?.main || HERO_DEFAULTS

  // No figure counters to hand down any more: the banner's statistic strip is
  // gone (see HeroPanel.jsx). The numbers that remain on the page are the ones
  // each block counts for itself — the tiles count their listings, the
  // catalogue prints its total — so nothing here is computed and thrown away.
  const ctx = {
    feed,
    hero,
    sellerEnabled: sellerFeaturesEnabled,
  }

  const shown = blocks.filter((block) => block.visible)
  // The banner carries the page's only <h1>. If the owner hides that block the
  // page still needs a heading for a screen reader and for a search engine, so
  // it is kept, invisible, instead of disappearing from the document.
  const heroShown = blocks.some((block) => block.key === 'hero' && block.visible)

  return (
    <>
      {!heroShown && (
        <h1 className="sr-only">{[hero.title, hero.titleAccent].filter(Boolean).join(' ')}</h1>
      )}

      {shown.map((block) => (
        <Fragment key={block.key}>{homeBlockElement(block, ctx)}</Fragment>
      ))}

      {/* The last place of the front page (registry key `home_bottom`). It is
          the strip of the owner's own advertising list, drawn only while a
          banner there is paid and running — otherwise the page ends where it
          always ended, with the contact band and the footer. */}
      <AdSlotMount slotKey="home_bottom" />
    </>
  )
}
