// Favorites — a per-user list of liked products, persisted through the API so
// it survives a page reload (never localStorage for app data).
//
// The store is a React context so any component can read and toggle favorites.
// The list is keyed by product id + kind (box/pallet), so the same id in two
// sections never collides.
//
// Reads and writes go through services/favoritesApi.js, which answers for the
// signed-in visitor alone (/api/me/favorites). The generic collection API is
// closed to visitors, so using it here left the heart grey after a click.

import { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react'
import { getFavorites, addFavorite, removeFavorite } from '../services/favoritesApi.js'
import { useAuth } from './authStore.jsx'

const FavoritesContext = createContext(null)

export function FavoritesProvider({ children }) {
  const { user } = useAuth()
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)

  // Load favorites when user changes
  useEffect(() => {
    let alive = true
    setLoading(true)

    if (!user) {
      setFavorites([])
      setLoading(false)
      return
    }

    getFavorites()
      .then((rows) => {
        if (!alive) return
        setFavorites(Array.isArray(rows) ? rows : [])
        setLoading(false)
      })
      .catch(() => {
        if (alive) {
          setFavorites([])
          setLoading(false)
        }
      })

    return () => {
      alive = false
    }
  }, [user])

  // Check if a product is favorited
  const isFavorite = useCallback(
    (productId, kind = 'box') => {
      return favorites.some(
        (f) => String(f.productId) === String(productId) && f.kind === kind
      )
    },
    [favorites]
  )

  // Toggle favorite status
  const toggleFavorite = useCallback(
    async (productId, kind = 'box', product = {}) => {
      if (!user) return

      const existing = favorites.find(
        (f) => String(f.productId) === String(productId) && f.kind === kind
      )

      if (existing) {
        // Remove
        await removeFavorite(productId, kind)
        setFavorites((prev) => prev.filter((f) => f.id !== existing.id))
      } else {
        // Add
        const saved = await addFavorite({
          productId: String(productId),
          kind,
          productName: product.name || '',
          productImage: product.imageUrl || product.image || '',
          productPrice: Number(product.price) || 0,
          productSlug: product.slug || '',
        })
        setFavorites((prev) => [...prev, saved])
      }
    },
    [user, favorites]
  )

  const value = useMemo(
    () => ({
      favorites,
      loading,
      isFavorite,
      toggleFavorite,
      count: favorites.length,
    }),
    [favorites, loading, isFavorite, toggleFavorite]
  )

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext)
  if (!ctx) throw new Error('useFavorites must be used inside <FavoritesProvider>')
  return ctx
}
