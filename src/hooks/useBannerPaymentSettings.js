// «Чи приймають зараз гроші за банери?» — одне читання, яке робить сторінка покупця.
//
// The owner can switch banner payments off at any moment, and a page that was
// opened five minutes ago must not keep inviting a transfer. This hook reads the
// PUBLIC answer (`GET /api/banner-payment-settings`) and says three things apart:
//
//   settings   what this visitor may be shown — a card, or only the sentence
//              that says money is not being taken;
//   open       true / false — the owner's switch as it is NOW; `null` while the
//              answer is still on its way or could not be read at all;
//   error      «перевірити не вдалося» — deliberately NOT the same as «закрито».
//
// WHY THAT DISTINCTION MATTERS. A buyer who already has an order is looking at
// requisites he was shown when he placed it. Losing the network must not tell him
// the owner stopped taking money (that is a statement about somebody's decision,
// not about the signal), while a real «closed» must remove the card from the
// screen. `open === null` means «не знаємо» and every caller keeps what it had.
//
// NOTHING IS STORED. No localStorage, no module-level cache: reload the page and
// the answer comes from the server again, which is the whole point of a switch.

import { useCallback, useEffect, useState } from 'react'
import { readPublicBannerPaymentSettings } from '../services/bannerPaymentSettingsApi.js'

/**
 * @param {object}  options
 * @param {number}  options.refreshMs  re-read on this interval while mounted
 *                                     (0 = only on mount and on `reload()`)
 */
export default function useBannerPaymentSettings({ refreshMs = 0 } = {}) {
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [checkedAt, setCheckedAt] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)

    readPublicBannerPaymentSettings()
      .then((answer) => {
        if (!alive) return
        // A failed read keeps the LAST known answer: an unknown switch is not a
        // closed one, and a page that already showed a card has no reason to
        // hide it because one request timed out.
        if (answer.ok) {
          setSettings(answer.settings)
          setError('')
          setCheckedAt(Date.now())
        } else {
          setError(answer.error || 'Не вдалося перевірити прийом оплати.')
        }
        setLoading(false)
      })
      .catch((failure) => {
        if (!alive) return
        setError(String(failure?.message || 'Не вдалося перевірити прийом оплати.'))
        setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [attempt])

  useEffect(() => {
    if (!refreshMs || refreshMs < 10_000) return undefined
    const timer = setInterval(() => setAttempt((value) => value + 1), refreshMs)
    return () => clearInterval(timer)
  }, [refreshMs])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  return {
    settings,
    // `null` = не знаємо (ще читаємо або немає зв’язку) — НЕ «закрито».
    open: settings ? settings.enabled !== false : null,
    notice: String(settings?.notice || ''),
    loading,
    error,
    checkedAt,
    reload,
  }
}
