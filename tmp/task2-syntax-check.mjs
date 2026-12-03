// Syntax check for the public surfaces touched in this consistency pass
// (task 2/4). Every file is bundled on its own, so a broken JSX tag, a missing
// import or a stale className variable fails here instead of in the browser.
import { build } from 'esbuild'

const files = [
  'src/components/ui/PromotedBadge.jsx',
  'src/components/ui/ProductCard.jsx',
  'src/components/ui/ListingCard.jsx',
  'src/components/ads/ProductBannerSlot.jsx',
  'src/features/home/HomePage.jsx',
  'src/features/home/NewListings.jsx',
  'src/features/home/PromotedRow.jsx',
  'src/features/home/CatalogShowcase.jsx',
  'src/features/home/QuickStats.jsx',
  'src/features/catalog/CatalogPage.jsx',
  'src/features/catalog/CatalogFilters.jsx',
  'src/features/catalog/CatalogInfo.jsx',
  'src/features/catalog/TopLegend.jsx',
  'src/features/catalog/ItemCard.jsx',
  'src/features/product/ProductDetailPage.jsx',
  'src/features/product/SellerBlock.jsx',
]

let failed = 0
for (const file of files) {
  try {
    await build({
      entryPoints: [file],
      bundle: true,
      write: false,
      format: 'esm',
      jsx: 'automatic',
      loader: { '.js': 'jsx', '.jsx': 'jsx' },
      logLevel: 'silent',
      external: ['react', 'react-dom', 'react-router-dom', 'react/jsx-runtime'],
    })
    console.log(`  ✓ ${file}`)
  } catch (error) {
    failed += 1
    console.log(`  ✗ ${file}`)
    for (const message of error.errors || []) {
      console.log(`      ${message.text} (${message.location?.file}:${message.location?.line})`)
    }
  }
}

console.log(failed ? `\n${failed} файл(ів) не збирається` : '\nУсі файли збираються')
process.exit(failed ? 1 : 0)
