// Sellers client — the marketplace layer of the shop.
//
// Everything a seller does (register a shop, add and edit products, read their
// orders) and everything a buyer reads about a seller (directory, profile,
// reviews) goes through here. The visitor session token is attached by
// sessionClient; the server decides what the caller is allowed to see and do.
//
// Public reads (approved shops, approved products, reviews) need no session.

import { list, get } from './api.js'
import { sessionRequest } from './sessionClient.js'
import { getStoredToken } from './authApi.js'

// --- Public storefront ------------------------------------------------------

/** Approved shops only — the server hides pending and rejected ones. */
export const listSellers = () => list('sellers')

/** One shop by its URL slug (approved only). */
export async function getSellerBySlug(slug) {
  const sellers = await list('sellers')
  return sellers.find((seller) => seller.slug === slug) || null
}

/** Every review of one shop, newest first. */
export async function listSellerReviews(sellerId) {
  const reviews = await list('sellerReviews')
  return reviews
    .filter((review) => String(review.sellerId) === String(sellerId))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
}

// Every catalog section a shop can sell in, with the URL segment its product
// pages live under (boxes → /box, pallets → /pallet, the rest keep their name).
const SELLER_COLLECTIONS = [
  { collection: 'boxes', basePath: '/box' },
  { collection: 'pallets', basePath: '/pallet' },
  { collection: 'electronics', basePath: '/electronics' },
  { collection: 'clothing', basePath: '/clothing' },
  { collection: 'shoes', basePath: '/shoes' },
  { collection: 'furniture', basePath: '/furniture' },
  { collection: 'cars', basePath: '/cars' },
  { collection: 'realestate', basePath: '/realestate' },
  { collection: 'services', basePath: '/services' },
  { collection: 'kids', basePath: '/kids' },
  { collection: 'other', basePath: '/other' },
]

/** Approved products of one shop, flattened from every catalog collection. */
export async function listSellerProducts(sellerId) {
  const results = await Promise.all(
    SELLER_COLLECTIONS.map(({ collection }) => list(collection).catch(() => []))
  )
  return results
    .flatMap((rows, index) =>
      (Array.isArray(rows) ? rows : []).map((item) => ({
        ...item,
        collection: SELLER_COLLECTIONS[index].collection,
        basePath: SELLER_COLLECTIONS[index].basePath,
      }))
    )
    .filter((item) => String(item.sellerId) === String(sellerId))
}

/** The shop behind a product, or null for the owner's own catalog items. */
export async function getProductSeller(product) {
  if (!product?.sellerId) return null
  try {
    return await get('sellers', product.sellerId)
  } catch {
    return null
  }
}

// --- Admin visibility -------------------------------------------------------
//
// The owner has ONE switch in the panel that takes every listing a visitor
// published off the storefront at once («приховати всі об’явлення
// користувачів»), and one that puts them back. A swept listing is still the
// seller's — photos, price and orders stay — but shoppers cannot open it, so the
// cabinet must say so plainly instead of showing an empty shelf.
//
// These two helpers are the only place that rule is spelled out in the cabinet,
// so the banner, the badge and the disabled buttons can never disagree.

/** True when the administrator has taken this listing off the storefront. */
export const isHiddenByAdmin = (product) => product?.adminHidden === true

/** The seller's listings the administrator currently hides, newest first. */
export const hiddenByAdmin = (products) =>
  (Array.isArray(products) ? products : [])
    .filter(isHiddenByAdmin)
    .sort((a, b) => String(b.adminHiddenAt || b.updatedAt || '').localeCompare(String(a.adminHiddenAt || a.updatedAt || '')))

// --- Seller cabinet ---------------------------------------------------------

/** Submit a shop for review. Requires a signed-in visitor. */
export const registerSeller = (payload) =>
  sessionRequest('/seller/register', { method: 'POST', body: payload })

/** The signed-in seller's shop, products and orders. */
export const getMyShop = () => sessionRequest('/seller/me')

/** Edit the shop's own details (name, phone, city, description, avatar). */
export const updateMyShop = (changes) =>
  sessionRequest('/seller/profile', { method: 'PATCH', body: changes })

export const createProduct = (product) =>
  sessionRequest('/seller/products', { method: 'POST', body: product })

export const updateProduct = (id, changes) =>
  sessionRequest(`/seller/products/${id}`, { method: 'PATCH', body: changes })

export const deleteProduct = (id) =>
  sessionRequest(`/seller/products/${id}`, { method: 'DELETE' })

/**
 * Upload one file for a listing — a photo or a video. The file lands in
 * /uploads and the served URL is returned, so the form stores a plain string
 * like the admin panel does. Only a signed-in seller may upload — the server
 * checks the session, the shop's approval and the file type.
 */
export async function uploadProductFile(file) {
  const token = getStoredToken()
  const form = new FormData()
  form.append('file', file)
  const response = await fetch('/api/seller/upload', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || 'Не вдалося завантажити файл')
  return data.url
}

/** A photo for the listing gallery. */
export const uploadProductImage = uploadProductFile

/** A video for the listing gallery — same endpoint, the server accepts video/*. */
export const uploadProductVideo = uploadProductFile

// --- Promotion --------------------------------------------------------------

/** Buy a promotion for one of the seller's own listings. The plans and the
 *  placements come from src/lib/promotions.js, so the dialog and the server
 *  agree on the price and the length. */
export const promoteListing = (productId, { plan, placement }) =>
  sessionRequest(`/seller/products/${productId}/promote`, {
    method: 'POST',
    body: { plan, placement },
  })

/** Every promotion the signed-in seller has bought, newest first. The status is
 *  the one the promotion has right now — an ended one reads as «expired». */
export const listMyPromotions = () => sessionRequest('/seller/promotions')

/** Stop a promotion before its end date; the ТОП badge disappears at once. */
export const cancelPromotion = (id) =>
  sessionRequest(`/seller/promotions/${id}/cancel`, { method: 'POST', body: {} })

// --- Reviews ----------------------------------------------------------------

/** Leave (or update) the signed-in buyer's review of a shop. */
export const submitReview = (sellerId, { rating, text, orderId }) =>
  sessionRequest(`/sellers/${sellerId}/reviews`, {
    method: 'POST',
    body: { rating, text, orderId },
  })
