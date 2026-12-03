// Favourites of the signed-in visitor — the heart on a product card.
//
// The list belongs to ONE account, so it is read and written through the
// visitor session (/api/me/favorites) and never through the generic collection
// API: that one is closed to visitors, which is exactly why the heart used to
// stay grey after a click. The rows still land in the `favorites` collection,
// so the owner sees them in the admin panel.

import { sessionRequest } from './sessionClient.js'

/** Every product this visitor has liked, newest last. */
export const getFavorites = () => sessionRequest('/me/favorites')

/** Like a product. Returns the stored row (the same one if it already exists). */
export const addFavorite = (entry) =>
  sessionRequest('/me/favorites', { method: 'POST', body: entry })

/** Unlike a product — by product id and the section it belongs to. */
export const removeFavorite = (productId, kind) =>
  sessionRequest(
    `/me/favorites/${encodeURIComponent(productId)}${kind ? `?kind=${encodeURIComponent(kind)}` : ''}`,
    { method: 'DELETE' }
  )
