import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { setToken, getToken } from '../services/api.js'
import { adminLogin, revokeCurrentSession } from '../services/securityApi.js'

// Admin session. The token the server hands back lives in React state ONLY —
// never localStorage, never a file. A reload drops it and returns to the login
// form; that is correct, not a bug to work around.
//
// The session is also time-boxed on the client, mirroring the server: it ends
// after the idle window the server announced (30 minutes) or at its absolute
// expiry, whichever comes first. Signing out revokes the session server-side,
// so the token cannot be replayed even if it was copied.
const AdminAuthContext = createContext(null)

const DEFAULT_IDLE_MS = 30 * 60 * 1000
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'focus']

export function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [notice, setNotice] = useState('')
  const [remainingMs, setRemainingMs] = useState(0)
  const lastActivity = useRef(Date.now())

  const signIn = useCallback(async (password, captcha, account = '') => {
    const data = await adminLogin(password, captcha, account)
    lastActivity.current = Date.now()
    setNotice('')
    setSession({
      expiresAt: data.expiresAt || null,
      idleTimeoutMs: Number(data.idleTimeoutMs) || DEFAULT_IDLE_MS,
      admin: data.admin || null,
    })
    return data
  }, [])

  const signOut = useCallback((reason = '') => {
    // Best effort: the local token is dropped either way, so the panel is closed
    // even if the network call fails. The token is handed over explicitly — it
    // is cleared from memory on the very next line.
    const current = getToken()
    if (current) revokeCurrentSession(current).catch(() => {})
    setToken(null)
    setSession(null)
    setRemainingMs(0)
    setNotice(reason)
  }, [])

  // Idle watchdog. Any interaction pushes the deadline forward; the server does
  // the same on every request, so both sides agree on when the session is dead.
  useEffect(() => {
    if (!session) return undefined
    const idleMs = session.idleTimeoutMs || DEFAULT_IDLE_MS
    const absolute = session.expiresAt ? new Date(session.expiresAt).getTime() : 0

    const mark = () => {
      lastActivity.current = Date.now()
    }
    ACTIVITY_EVENTS.forEach((name) => window.addEventListener(name, mark, { passive: true }))

    const tick = () => {
      const now = Date.now()
      if (absolute && now >= absolute) {
        signOut('Час сесії минув. Увійдіть знову, щоб продовжити.')
        return
      }
      const idleLeft = idleMs - (now - lastActivity.current)
      if (idleLeft <= 0) {
        signOut('Сесію закрито через неактивність. Увійдіть знову.')
        return
      }
      setRemainingMs(absolute ? Math.min(idleLeft, absolute - now) : idleLeft)
    }

    tick()
    const timer = window.setInterval(tick, 15000)
    return () => {
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, mark))
      window.clearInterval(timer)
    }
  }, [session, signOut])

  const value = useMemo(
    () => ({
      authed: Boolean(session),
      signIn,
      signOut,
      notice,
      clearNotice: () => setNotice(''),
      remainingMs,
      idleTimeoutMs: session?.idleTimeoutMs || DEFAULT_IDLE_MS,
      expiresAt: session?.expiresAt || null,
    }),
    [session, signIn, signOut, notice, remainingMs],
  )

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) throw new Error('useAdminAuth must be used inside <AdminAuthProvider>')
  return ctx
}
