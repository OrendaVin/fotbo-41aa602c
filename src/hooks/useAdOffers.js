// What a buyer pays for an advertising service RIGHT NOW — campaigns included.
//
// The server prices every term of every service (РЕКЛАМА › Акції та знижки) and
// answers with three numbers per term: the base price of the price list, the
// price after the campaign that is running, and how much that saves. This hook
// is the only thing a screen has to read to print them, and it prints the very
// numbers the checkout charges — the arithmetic lives in src/lib/adPromotions.js
// and is shared with the server.
//
// A failed read is not fatal: `offers` stays empty, every screen falls back to
// the plain price list, and the buyer is never shown a discount that the server
// would not apply.
//
// `enabled` lets a dialog fetch only when it is actually open, so a product page
// does not pay for a second request it never uses.

import { useEffect, useState } from 'react'
import { getAdPromotions } from '../services/adPromotionsApi.js'

/** One term of one service as the buyer sees it, or null when it is not sold. */
export function offerRow(offers, serviceKey, days) {
  const rows = offers?.[serviceKey]?.tariffs
  if (!Array.isArray(rows)) return null
  const wanted = Math.round(Number(days) || 0)
  return rows.find((row) => Math.round(Number(row.days) || 0) === wanted) || null
}

/** Every term of one service with its live price — empty when nothing is sold. */
export function offerRows(offers, serviceKey) {
  const rows = offers?.[serviceKey]?.tariffs
  return Array.isArray(rows) ? rows : []
}

export function useAdOffers({ enabled = true } = {}) {
  const [payload, setPayload] = useState(null)
  const [loading, setLoading] = useState(Boolean(enabled))

  useEffect(() => {
    if (!enabled) return undefined
    let alive = true
    setLoading(true)
    getAdPromotions()
      .then((data) => {
        if (alive) setPayload(data)
      })
      .catch(() => {
        // The plain price list answers instead — see the note above.
        if (alive) setPayload(null)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [enabled])

  return {
    payload,
    offers: payload?.offers || {},
    promotions: payload?.promotions || [],
    loading,
  }
}

export default useAdOffers
