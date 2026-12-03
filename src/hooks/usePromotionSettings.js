import { useEffect, useState } from 'react'
import { getPromotionSettings } from '../services/promotionsApi.js'
import { getPromotionPricing } from '../services/promotionPricingApi.js'
import { normalizePromotionSettings } from '../lib/promotions.js'

// The owner's promotion prices — the two paid rows (VIP and ТОП) and the
// top-up bonus.
//
// TWO ANSWERS, ONE HOOK, because a screen needs both to print an honest price:
//
//   • `settings` — the on / off switches and the older single price row;
//   • `pricing`  — the price list the owner edits in РЕКЛАМА › Ціни та тарифи:
//                  the LENGTHS each row is sold in and what each one costs.
//
// A screen passes both to `tierCards(settings, pricing)` and prints exactly what
// the server will charge. When the price list cannot be read, `pricing` stays
// null and the older settings row answers instead — the screen still works and
// still cannot show a price the server would not charge.
//
// Both reads are public: a visitor has to see the price before signing in.

export function usePromotionSettings() {
  const [settings, setSettings] = useState(() => normalizePromotionSettings({}))
  const [pricing, setPricing] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true

    Promise.allSettled([getPromotionSettings(), getPromotionPricing()])
      .then(([settingsResult, pricingResult]) => {
        if (!alive) return
        if (settingsResult.status === 'fulfilled' && settingsResult.value) {
          setSettings(settingsResult.value)
        }
        if (pricingResult.status === 'fulfilled' && pricingResult.value) {
          setPricing(pricingResult.value)
        }
      })
      .finally(() => {
        // A failed read keeps the defaults: the screen still works, and the
        // server refuses anything the owner has switched off anyway.
        if (alive) setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [])

  return { settings, pricing, loading }
}

export default usePromotionSettings
