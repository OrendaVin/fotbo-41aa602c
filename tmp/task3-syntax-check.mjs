// Task 3 — parse every file this task touched, so a broken edit can never reach
// the build. esbuild is already a dependency of Vite; this only parses.
import { readFileSync } from 'fs'
import { transformSync } from 'esbuild'

const FILES = [
  'src/features/admin/AdminApp.jsx',
  'src/features/admin/AdsSectionPage.jsx',
  'src/features/admin/adsNav.js',
  'src/features/admin/adminNav.js',
  'src/features/admin/Dashboard.jsx',
  'src/features/admin/PromotionPricingPanel.jsx',
  'src/features/admin/PromotionSettingsPanel.jsx',
  'src/features/admin/PromotionTariffRow.jsx',
  'src/features/admin/AdsOrdersPanel.jsx',
  'src/features/admin/AdsPricingPanel.jsx',
  'src/features/admin/AdsPromotionsPanel.jsx',
  'src/features/admin/TariffJournalPanel.jsx',
  'src/features/admin/PaymentRequestsPanel.jsx',
  'src/features/admin/ResourceList.jsx',
  'src/features/admin/ResourceForm.jsx',
  'src/features/admin/fields.jsx',
  'src/features/advertising/ProductBannerOrderPage.jsx',
  'src/features/advertising/BannerOrderForm.jsx',
  'src/features/advertising/BannerOrderSummary.jsx',
  'src/features/advertising/BannerTermPicker.jsx',
  'src/features/advertising/BannerOrderStatusPage.jsx',
  'src/features/advertising/ProductBannerPayPage.jsx',
  'src/features/account/AccountBannerOrdersPanel.jsx',
  'src/features/payment/ServiceCheckoutPage.jsx',
  'src/features/payment/ServiceCheckoutReceipt.jsx',
  'src/features/payment/PaymentRequisitesBlock.jsx',
  'src/features/payment/ReceiptUploader.jsx',
  'src/components/ui/ScrollTable.jsx',
  'src/components/ui/StatusChip.jsx',
]

let failed = 0
for (const file of FILES) {
  try {
    transformSync(readFileSync(file, 'utf8'), { loader: 'jsx', jsx: 'automatic' })
    console.log(`  ✓ ${file}`)
  } catch (err) {
    failed += 1
    console.log(`  ✗ ${file}\n    ${err.message}`)
  }
}
console.log(failed ? `\n${failed} file(s) failed to parse` : '\nAll files parse')
process.exit(failed ? 1 : 0)
