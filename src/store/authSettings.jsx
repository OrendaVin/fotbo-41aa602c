// AuthSettings — global context for the doors of the site.
//
// The owner can close the sign-in form, the registration form, the shop
// application and the buyer↔seller chat from the admin panel («Доступ і
// реєстрація»). This context is how the rest of the site learns about that
// decision: the header hides its buttons, the gated pages show a calm notice
// instead of a form, and the panel's own screen reads the current state here.
//
// The server is the real lock — /api/auth/login, /api/auth/register,
// /api/seller/register and /api/chat/* refuse the request even if someone posts
// to them directly. This context only keeps the interface honest.
//
// Exposes the raw switches (loginEnabled, registrationEnabled,
// sellerRegisterEnabled, chatEnabled) plus the derived flags every component
// should use instead of guessing:
//   accountsEnabled       — any account feature is on at all
//   canLogin / canRegister — the two doors of a visitor account
//   sellerFeaturesEnabled — shops, seller cabinet, reviews, top-sellers strip
//   chatEnabled           — the internal buyer ↔ seller chat
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import {
  AUTH_SETTINGS_DEFAULTS,
  getAuthSettings,
  saveAuthSettings,
} from '../services/settingsApi.js'

const AuthSettingsContext = createContext(null)

export function AuthSettingsProvider({ children }) {
  const [settings, setSettings] = useState(AUTH_SETTINGS_DEFAULTS)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    const next = await getAuthSettings()
    setSettings(next)
    setLoading(false)
    return next
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  // The panel saves through here, so the header reacts the moment the switch is
  // flipped — no reload needed.
  const save = useCallback(async (changes) => {
    const next = await saveAuthSettings(changes)
    setSettings(next)
    return next
  }, [])

  const value = useMemo(() => {
    const canLogin = settings.loginEnabled !== false
    const canRegister = settings.registrationEnabled !== false
    // Accounts are "on" while at least one door is open. Both closed means the
    // site is a plain catalogue: no cabinet, no shops, no reviews, no chat.
    const accountsEnabled = canLogin || canRegister
    const sellerFeaturesEnabled = accountsEnabled && settings.sellerRegisterEnabled !== false
    const chatOn = accountsEnabled && settings.chatEnabled !== false

    return {
      ...settings,
      loading,
      refresh,
      save,
      // Derived flags — the single source of truth for every visibility check.
      accountsEnabled,
      canLogin,
      canRegister,
      sellerFeaturesEnabled,
      chatEnabled: chatOn,
    }
  }, [settings, loading, refresh, save])

  return <AuthSettingsContext.Provider value={value}>{children}</AuthSettingsContext.Provider>
}

export function useAuthSettings() {
  const context = useContext(AuthSettingsContext)
  if (!context) {
    // A component rendered outside the provider still gets the safe answer:
    // everything open, nothing hidden.
    return {
      ...AUTH_SETTINGS_DEFAULTS,
      loading: false,
      refresh: async () => {},
      save: async () => {},
      accountsEnabled: true,
      canLogin: true,
      canRegister: true,
      sellerFeaturesEnabled: true,
      chatEnabled: true,
    }
  }
  return context
}
