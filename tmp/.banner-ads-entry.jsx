
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BannerAdsSectionPage from "/workspace/src/features/admin/BannerAdsSectionPage.jsx"

globalThis.fetch = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } })

const page = (path) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/admin/banner-ads/:tab" element={<BannerAdsSectionPage />} />
        <Route path="/admin/banner-ads/:tab/:view" element={<BannerAdsSectionPage />} />
      </Routes>
    </MemoryRouter>,
  )

export const pages = {
  banners: page('/admin/banner-ads/banners'),
  listing: page('/admin/banner-ads/banners/listing'),
  requests: page('/admin/banner-ads/banners/requests'),
  slots: page('/admin/banner-ads/slots'),
  prices: page('/admin/banner-ads/pricing'),
  promotions: page('/admin/banner-ads/pricing/promotions'),
  orders: page('/admin/banner-ads/pricing/orders'),
  payments: page('/admin/banner-ads/pricing/payments'),
  stats: page('/admin/banner-ads/stats'),
}
