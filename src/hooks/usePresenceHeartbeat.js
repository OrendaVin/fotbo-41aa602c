// Keeps the signed-in visitor marked as «на сайті» for the owner's panel.
//
// Pings once when the visitor signs in, then every minute while the tab is
// open, and again the moment they come back to the tab. A hidden tab does not
// ping — someone who left the site an hour ago should not read as online — and
// the server throttles the write anyway, so this costs almost nothing.
//
// Mounted once, inside the auth provider, so every page is covered without a
// single component knowing about it.

import { useEffect } from 'react'
import { sendHeartbeat } from '../services/presenceApi.js'

const INTERVAL_MS = 60_000

export default function usePresenceHeartbeat(user) {
  const userId = user?.id || null

  useEffect(() => {
    if (!userId) return undefined

    let stopped = false
    const ping = () => {
      if (stopped) return
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
      sendHeartbeat(window.location.pathname)
    }

    ping()
    const timer = setInterval(ping, INTERVAL_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') ping()
    }
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [userId])
}
