// Renders the public surfaces touched in this pass with react-dom/server and
// checks what actually comes out of them: the paid mark, the ad frame, the
// catalogue legend, the seller block and a listing card. A component that
// throws — a remembered TONES field that no longer exists, a missing import —
// fails here, not on a phone.
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const entry = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import PromotedBadge, { TierMark } from '${process.cwd()}/src/components/ui/PromotedBadge.jsx'
import TopLegend from '${process.cwd()}/src/features/catalog/TopLegend.jsx'
import { PromotedTierRow } from '${process.cwd()}/src/features/home/PromotedRow.jsx'
import { ProductBanner } from '${process.cwd()}/src/components/ads/ProductBannerSlot.jsx'
import ListingCard from '${process.cwd()}/src/components/ui/ListingCard.jsx'
import { SiteTextsProvider } from '${process.cwd()}/src/store/siteTexts.jsx'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '${process.cwd()}/src/store/authStore.jsx'
import { FavoritesProvider } from '${process.cwd()}/src/store/favoritesStore.jsx'

// A router, the site texts, the signed-in visitor and the saved listings are
// part of every public surface (a card links, the legend reads an editable
// caption, the heart asks who is signed in and what they saved), so all four are
// mounted around the render.
const wrap = (node) =>
  React.createElement(
    MemoryRouter,
    null,
    React.createElement(
      AuthProvider,
      null,
      React.createElement(
        FavoritesProvider,
        null,
        React.createElement(SiteTextsProvider, null, node)
      )
    )
  )
const draw = (node) => renderToStaticMarkup(wrap(node))

const now = Date.now()
const day = 24 * 60 * 60 * 1000
const vip = { id: '1', name: 'iPhone 15 Pro', price: 42000, slug: 'iphone-15', collection: 'electronics', basePath: '/electronics', promotionTier: 'vip', promotionExpiresAt: new Date(now + day * 3).toISOString(), createdAt: new Date(now - day).toISOString(), city: 'Київ' }
const top = { ...vip, id: '2', name: 'Ноутбук ASUS', slug: 'asus', promotionTier: 'top', promotionExpiresAt: new Date(now + day * 2).toISOString() }
const plain = { ...vip, id: '3', name: 'Навушники', slug: 'buds', promotionTier: '', promotionExpiresAt: '' }
const expired = { ...vip, id: '4', name: 'Старий ТОП', slug: 'old', promotionTier: 'top', promotionExpiresAt: new Date(now - day).toISOString() }

export const out = {
  markVip: draw(React.createElement(TierMark, { tier: 'vip' })),
  markTop: draw(React.createElement(TierMark, { tier: 'top' })),
  markNone: draw(React.createElement(TierMark, { tier: 'none' })),
  badgeVip: draw(React.createElement(PromotedBadge, { listing: vip })),
  badgePlain: draw(React.createElement(PromotedBadge, { listing: plain })),
  badgeExpired: draw(React.createElement(PromotedBadge, { listing: expired })),
  legend: draw(React.createElement(TopLegend, { count: 2 })),
  legendNone: draw(React.createElement(TopLegend, { count: 0 })),
  rowTop: draw(React.createElement(PromotedTierRow, { tier: 'top', items: [top] })),
  rowVip: draw(React.createElement(PromotedTierRow, { tier: 'vip', items: [vip] })),
  banner: draw(React.createElement(ProductBanner, { banner: { id: 'b1', name: 'Тест', imageUrl: '/uploads/a.jpg', mobileImageUrl: '/uploads/b.jpg', startsAt: new Date(now - day).toISOString(), endsAt: new Date(now + day).toISOString(), enabled: true } })),
  bannerExpired: draw(React.createElement(ProductBanner, { banner: { id: 'b2', imageUrl: '/uploads/a.jpg', startsAt: new Date(now - day * 3).toISOString(), endsAt: new Date(now - day).toISOString(), enabled: true } })),
  card: draw(React.createElement(ListingCard, { listing: top, to: '/electronics/asus' })),
}
`

const dir = mkdtempSync(join(tmpdir(), 'market-task2-'))
const file = join(dir, 'entry.jsx')
writeFileSync(file, entry)

const result = await build({
  entryPoints: [file],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  external: ['react', 'react-dom', 'react-router-dom', 'react/jsx-runtime', 'react-dom/server'],
  absWorkingDir: process.cwd(),
  logLevel: 'silent',
})

const code = result.outputFiles[0].text
const bundlePath = join(process.cwd(), 'tmp', '.task2-render-bundle.mjs')
writeFileSync(bundlePath, code)
const mod = await import(pathToFileURL(bundlePath).href)
const out = mod.out

let failed = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failed += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

// ── One mark, one look ────────────────────────────────────────────────────
check('VIP mark is a filled gold pill', out.markVip.includes('bg-gold text-dark'))
check('ТОП mark is an outlined pill with the gold rule', out.markTop.includes('border-l-gold'))
check('no tier → no mark at all', out.markNone === '')
check('a running VIP listing wears the mark', out.badgeVip.includes('VIP'))
check('an ordinary listing wears nothing', out.badgePlain === '')
check('an expired placement wears nothing', out.badgeExpired === '')
check('no badge carries a hand-made shadow', !/shadow-sm|shadow-md|shadow-dark/.test(out.badgeVip + out.markTop))

// ── The catalogue legend uses the same chip ───────────────────────────────
check('the legend wears the same ТОП chip', out.legend.includes('border-l-gold'))
check('the legend states the count', out.legend.includes('ТОП: 2') || out.legend.includes('2 —'))
check('no ТОП → no legend line', out.legendNone === '')

// ── The paid rows ─────────────────────────────────────────────────────────
check('a ТОП row draws its strip', out.rowTop.includes('bg-gradient-to-br from-dark'))
check('a ТОП row has no coloured glow', !out.rowTop.includes('shadow-['))
check('a VIP row draws the gold frame', out.rowVip.includes('from-gold'))
check('a VIP row has no coloured glow', !out.rowVip.includes('shadow-['))
check('each paid row prints its cards once', (out.rowTop.match(/<article/g) || []).length === 1)

// ── The product banner ────────────────────────────────────────────────────
check('a live banner uses the site ad frame', out.banner.includes('border-line') && out.banner.includes('hover:border-gold/50'))
check('a live banner is labelled once', out.banner.includes('Реклама'))
check('a live banner serves a phone picture', out.banner.includes('max-width: 639px'))
check('an ended banner draws nothing', out.bannerExpired === '')

// ── The card itself ───────────────────────────────────────────────────────
check('a card prints the listing once', (out.card.match(/<article/g) || []).length === 1)
check('a card links to its own page', out.card.includes('/electronics/asus'))

console.log(failed ? `\n${failed} перевірок не пройшло` : '\nУсі перевірки пройдено')
process.exit(failed ? 1 : 0)
