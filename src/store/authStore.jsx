// Auth — global context for the signed-in visitor.
// The session token lives in localStorage (see services/authApi.js) so a
// reload keeps the visitor signed in; the user record itself always comes
// from the server, never from local storage.
//
// The same context carries the MARKETPLACE side of the account: a visitor may
// also be a seller, so `seller` holds their shop (or null) together with its
// moderation status. Every seller surface — the registration form, the pending
// gate, the cabinet, the chat — reads the shop from here instead of fetching it
// again, so one approval decision is reflected everywhere at once.
//
// Exposes: user, seller, sellerStatus, isSeller, loading, sellerLoading,
//          register(), login(), logout(), refresh(), refreshSeller(),
//          registerSeller(), updateProfile().

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as authApi from '../services/authApi.js'
import { getMyShop, registerSeller as submitSellerApplication } from '../services/sellersApi.js'
import usePresenceHeartbeat from '../hooks/usePresenceHeartbeat.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // `loading` is true until the stored session has been checked once, so the
  // header does not flash "Увійти" for a visitor who is already signed in.
  const [loading, setLoading] = useState(true)
  // The signed-in visitor's shop, or null when they never applied.
  const [seller, setSeller] = useState(null)
  const [sellerLoading, setSellerLoading] = useState(false)

  // Reads the shop of the current session. A visitor without a shop simply gets
  // null — that is a normal answer, not an error.
  const refreshSeller = useCallback(async () => {
    setSellerLoading(true)
    try {
      const data = await getMyShop()
      const shop = data?.seller || null
      setSeller(shop)
      return shop
    } catch {
      setSeller(null)
      return null
    } finally {
      setSellerLoading(false)
    }
  }, [])

  const refresh = useCallback(async () => {
    try {
      const current = await authApi.me()
      setUser(current || null)
      if (current) await refreshSeller()
      else setSeller(null)
      return current || null
    } catch {
      setUser(null)
      setSeller(null)
      return null
    } finally {
      setLoading(false)
    }
  }, [refreshSeller])

  useEffect(() => {
    refresh()
  }, [refresh])

  // Tells the server this visitor is on the site, so the owner's panel can show
  // «На сайті» next to their account and their shop. Runs only while signed in.
  usePresenceHeartbeat(user)

  const register = useCallback(
    async ({ name, email, phone, password, login, captchaId, captchaAnswer }) => {
      const created = await authApi.register({
        name,
        email,
        phone,
        password,
        login,
        captchaId,
        captchaAnswer,
      })
      setUser(created)
      // A brand-new account has no shop yet, but the call keeps the state honest
      // if the same e-mail already owned one.
      await refreshSeller()
      return created
    },
    [refreshSeller]
  )

  const login = useCallback(
    async ({ email, password, login, captchaId, captchaAnswer }) => {
      const signedIn = await authApi.login({ email, password, login, captchaId, captchaAnswer })
      setUser(signedIn)
      await refreshSeller()
      return signedIn
    },
    [refreshSeller]
  )

  // Saves the visitor's own account changes and refreshes the header/profile.
  const updateProfile = useCallback(async (changes) => {
    const updated = await authApi.updateProfile(changes)
    setUser(updated)
    return updated
  }, [])

  // Uploads the profile photo (JPG, PNG, WEBP or an animated GIF) and stores it
  // on the account. The server answers with the fresh user record, so the
  // header avatar changes the moment the file lands.
  const uploadAvatar = useCallback(async (file) => {
    const data = await authApi.uploadAvatar(file)
    if (data?.user) setUser(data.user)
    return data
  }, [])

  // Submits a shop for the owner's review. The server flips the account role to
  // "seller" and returns both records, so the header and the gate update at once.
  const registerSeller = useCallback(async (payload) => {
    const data = await submitSellerApplication(payload)
    const shop = data?.seller || null
    setSeller(shop)
    if (data?.user) setUser(data.user)
    else {
      const current = await authApi.me().catch(() => null)
      if (current) setUser(current)
    }
    return shop
  }, [])

  const logout = useCallback(async () => {
    await authApi.logout()
    setUser(null)
    setSeller(null)
  }, [])

  const value = useMemo(
    () => ({
      user,
      seller,
      sellerStatus: seller?.status || null,
      isSeller: Boolean(seller),
      loading,
      sellerLoading,
      register,
      login,
      logout,
      refresh,
      refreshSeller,
      registerSeller,
      updateProfile,
      uploadAvatar,
    }),
    [
      user,
      seller,
      loading,
      sellerLoading,
      register,
      login,
      logout,
      refresh,
      refreshSeller,
      registerSeller,
      updateProfile,
      uploadAvatar,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
