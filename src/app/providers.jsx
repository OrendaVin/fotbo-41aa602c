// Global providers wrap the whole app exactly once.
// BoxAmazon — SiteTexts holds every editable site string, Auth holds the
// signed-in visitor (session token in localStorage, user record from the API),
// AuthSettings holds the owner's two access switches (sign-in / registration).
// FavoritesProvider holds the per-user list of liked products.
// WalletProvider holds the visitor's balance, its history and the top-up
// promotion running right now — one balance for the header, the cabinet and the
// «Просунути» dialog.
// LanguageProvider holds the Укр/Рус choice made in the header.

import { SiteTextsProvider } from '../store/siteTexts.jsx'
import { AuthProvider } from '../store/authStore.jsx'
import { AuthSettingsProvider } from '../store/authSettings.jsx'
import { FavoritesProvider } from '../store/favoritesStore.jsx'
import { WalletProvider } from '../store/walletStore.jsx'
import { LanguageProvider } from '../store/language.jsx'

export default function Providers({ children }) {
  return (
    <LanguageProvider>
      <SiteTextsProvider>
        <AuthSettingsProvider>
          <AuthProvider>
            <WalletProvider>
              <FavoritesProvider>{children}</FavoritesProvider>
            </WalletProvider>
          </AuthProvider>
        </AuthSettingsProvider>
      </SiteTextsProvider>
    </LanguageProvider>
  )
}
