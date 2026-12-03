// «Тов-баннер» на сторінці оголошення — одне запитання до сервера: що зараз
// стоїть у цьому рекламному місці?
//
// Відповідь приходить із публічної адреси `/api/product-banner`: вона не
// потребує токена й віддає лише той банер, чий оплачений строк триває просто
// зараз. Тому сторінка ніколи не вирішує сама, «живий» банер чи ні — вона лише
// малює те, що прийшло, або не малює нічого.
//
// Запит кешується на час завантаження сторінки (як і банери в
// useActiveBanners.js): місце на сторінці одне, тож другого виклику не буде,
// навіть якщо хук змонтується двічі.
//
// Один таймер, одна обіцянка: якщо строк показу закінчується, поки сторінка
// відкрита, блок зникає сам, без перезавантаження — саме цього вимагає
// «після закінчення оплаченого строку банер автоматично зникає».

import { useEffect, useState } from 'react'
import { getLiveProductBanner } from '../services/productBannerApi.js'
import { timeOf } from '../lib/productBanner.js'

/** The longest delay `setTimeout` accepts. A term longer than this is simply
 *  re-read the next time the page is opened. */
const MAX_DELAY = 2147483647
/** A day is long enough for a page that stays open; a longer term is re-read on
 *  the next visit instead of holding a timer for weeks. */
const MAX_WATCH = 24 * 60 * 60 * 1000

let pending = null

function load() {
  if (!pending) {
    pending = getLiveProductBanner().catch((error) => {
      // A failed request must not be cached forever — the next visit retries.
      pending = null
      throw error
    })
  }
  return pending
}

/** The live banner, or `null` when the place is empty / the request failed. */
export default function useProductBanner() {
  const [banner, setBanner] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true

    load()
      .then((data) => {
        if (!alive) return
        setBanner(data?.banner || null)
        setLoading(false)
      })
      .catch(() => {
        // An empty place is a perfectly valid state — nothing is drawn.
        if (!alive) return
        setBanner(null)
        setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  // The paid term may run out while the visitor is still reading the listing.
  useEffect(() => {
    if (!banner) return undefined

    const end = timeOf(banner.endsAt)
    if (!Number.isFinite(end)) return undefined

    const left = end - Date.now()
    if (left <= 0) {
      setBanner(null)
      return undefined
    }
    if (left > MAX_WATCH) return undefined

    const timer = setTimeout(() => setBanner(null), Math.min(left + 1000, MAX_DELAY))
    return () => clearTimeout(timer)
  }, [banner])

  return { banner, loading }
}
