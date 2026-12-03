import { Navigate, useSearchParams } from 'react-router-dom'

// The old address of the seller cabinet — /seller/dashboard?tab=…
//
// The cabinet no longer has a route of its own: it lives inside the ONE account
// (/account), where a seller's listings, orders and shop profile are tabs of the
// same cabinet a buyer uses. Bookmarks, links in messages and the buttons on a
// listing page still point at the old address, so this route forwards them.
//
// The old tabs have different names in the account, and dropping the `?tab=`
// on the way used to land every old link on «Мої оголошення» — a seller who
// clicked «Замовлення» ended up on their product list. The map below keeps the
// intent, and `new=1` still opens the listing composer.

const TAB_MAP = {
  overview: '', // «Огляд» — the account has the same screen at its default tab
  products: 'listings', // «Мої товари» → «Мої оголошення»
  listings: 'listings',
  orders: 'orders',
  profile: 'profile', // «Профіль магазину» lives inside «Мій профіль»
  shop: 'profile',
}

export default function SellerCabinetRedirect() {
  const [params] = useSearchParams()
  const requested = String(params.get('tab') || '')

  const tab = requested in TAB_MAP ? TAB_MAP[requested] : TAB_MAP.products
  const next = new URLSearchParams()
  if (tab) next.set('tab', tab)
  // The composer opens only inside the listings tab — that is where the panel
  // reads `new=1` from.
  if (params.get('new') === '1' && tab === 'listings') next.set('new', '1')

  const query = next.toString()
  return <Navigate to={query ? `/account?${query}` : '/account'} replace />
}
