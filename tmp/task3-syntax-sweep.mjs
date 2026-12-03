// Syntax sweep for the files this step touched — a cheap first line of defence
// before the acceptance check boots React. Not part of the acceptance check.
import { readFileSync } from 'node:fs'
import { transformSync } from 'esbuild'

const files = [
  'src/features/admin/bannerBannersTab.jsx',
  'src/features/admin/bannerAds/bannerStatusActions.js',
  'src/features/admin/bannerAds/BannerHistoryDialog.jsx',
  'src/features/admin/bannerAds/BannerFormPanel.jsx',
  'src/features/admin/bannerAdsNav.js',
  'src/hooks/useAdSlotBanners.js',
  'src/components/ads/BannerSlot.jsx',
  'src/lib/sitePages.js',
]

let bad = 0
for (const file of files) {
  try {
    transformSync(readFileSync(file, 'utf8'), {
      loader: file.endsWith('.jsx') ? 'jsx' : 'js',
      jsx: 'automatic',
    })
    console.log(`  ok  ${file}`)
  } catch (error) {
    bad += 1
    console.log(`  ✗  ${file} — ${error.message}`)
  }
}
process.exit(bad ? 1 : 0)
