import { Navigate, useLocation } from 'react-router-dom'
import { ADS_ROOT_PATH, adsPath } from './adsNav.js'

// The old «РЕКЛАМА» address — now a REDIRECT into «Банерна реклама».
//
// The section is gone as a door: its four tabs (statistics, prices, campaigns,
// orders and payments) are banner advertising, and banner advertising has ONE
// section now (see BannerAdsSectionPage.jsx). This screen exists only so an old
// link keeps working — a bookmark, a journal row, or a «до цін» button inside
// one of the panels:
//
//   /admin/ads             → «Статистика»
//   /admin/ads/prices      → «Ціни та знижки › Ціни»
//   /admin/ads/promotions  → «Ціни та знижки › Знижки»
//   /admin/ads/orders      → «Ціни та знижки › Замовлення»
//   /admin/ads/payments    → «Ціни та знижки › Оплати»
//   /admin/ads/top-banner  → «Усі банери › Сторінка оголошення»
//
// `replace` keeps the browser history clean: the owner lands on the new tab and
// the «назад» button does not bounce them through the dead address again.

export default function AdsSectionPage() {
  const { pathname } = useLocation()
  const segment = pathname.startsWith(`${ADS_ROOT_PATH}/`)
    ? pathname.slice(ADS_ROOT_PATH.length + 1).split('/')[0]
    : ''
  // No segment — the section's own door, which always opened on the numbers.
  return <Navigate to={segment ? adsPath(segment) : adsPath('stats')} replace />
}
