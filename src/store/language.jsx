// Language — the site speaks Ukrainian.
//
// The header used to carry a Укр/Рус switch. It translated the home hero and the
// shop contacts block and nothing else: the listings, the categories, the FAQ,
// the articles, the delivery terms and every cabinet label are written in
// Ukrainian in db.json, so a visitor who pressed «Рус» landed on a page that was
// Russian for two lines and Ukrainian for the rest. A control that promises a
// language the site does not have is worse than no control, so it is unmounted
// until a full Russian edition exists (that needs Russian copy for the whole
// catalogue, not just for the chrome).
//
// The read API stays exactly as it was — `pick(uk, ru)` — so the components that
// already call it keep working: it now always answers in Ukrainian. That also
// means a visitor who once chose Russian (the preference was kept in
// localStorage) is not stranded on a half-translated page.

import { createContext, useCallback, useContext, useEffect, useMemo } from 'react'

const STORAGE_KEY = 'boxamazon.lang'

// The one language of the site. Add 'ru' here once every screen has Russian
// copy, and mount <LanguageSwitch /> in the header again.
const LANG = 'uk'

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  // A stored preference from the bilingual era would switch single strings to
  // Russian — drop it, so nobody sees a half-translated page.
  useEffect(() => {
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      /* private mode — nothing to forget */
    }
  }, [])

  // The <html lang> attribute gives screen readers and the browser's own
  // hyphenation the right language.
  useEffect(() => {
    document.documentElement.lang = LANG
  }, [])

  const setLang = useCallback(() => {}, [])

  // pick(uk, ru) — the one read API. With a single language the Ukrainian text
  // always wins, so no component has to change.
  const pick = useCallback((uk) => uk, [])

  const value = useMemo(
    () => ({ lang: LANG, setLang, pick, isRu: false }),
    [setLang, pick]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>')
  return ctx
}
