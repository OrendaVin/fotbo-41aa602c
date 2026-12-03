// Buyer ↔ seller chat client.
//
// The thread lives entirely on the site: the server strips Telegram links,
// external URLs, @handles, phone numbers and messenger names from every message
// before storing it (src/lib/messageFilter.js), so nothing here can be used to
// move a deal off the platform. The owner reads every thread from the admin
// panel — the same records, no separate copy.
//
// Supports: photo/video attachments (uploaded through /api/chat/upload and
// stored on the message itself) and emoji reactions (one per person per
// message, on the same server record).

import { sessionRequest } from './sessionClient.js'
import { getStoredToken } from './authApi.js'
import { deviceHeaders } from '../lib/deviceId.js'

/**
 * Open (or reuse) the thread about ONE listing.
 *
 * The listing id is all the server needs: it resolves the seller from the ad
 * itself (a browser may never decide who owns a listing), finds the existing
 * thread for (seller · buyer · listing) or creates exactly one, and answers with
 * the conversation plus `listing` — the ad the thread is about.
 */
export const openListingConversation = ({ listingId }) =>
  sessionRequest('/chat/conversations', { method: 'POST', body: { listingId } })

/** Open (or reuse) the general thread with a shop (started from its page). */
export const openSellerConversation = ({ sellerId }) =>
  sessionRequest('/chat/conversations', { method: 'POST', body: { sellerId } })

/**
 * The old single door, kept for the callers that still pass both values: with a
 * `listingId` (or the legacy `productId`) it opens THAT ad's thread, and only
 * without one does it fall back to the shop's general thread.
 */
export const openConversation = ({ sellerId, listingId, productId }) => {
  const id = listingId || productId || ''
  return id
    ? openListingConversation({ listingId: id })
    : sessionRequest('/chat/conversations', { method: 'POST', body: { sellerId } })
}

/** The signed-in visitor's threads — as a buyer, or as a seller. */
export const listConversations = () => sessionRequest('/chat/conversations')

/** One thread with all its messages. */
export const getConversation = (id) => sessionRequest(`/chat/conversations/${id}/messages`)

/** Send a message. The server returns the stored (filtered) message.
 *  Now supports media attachments (photos/videos). */
export const sendMessage = (id, text, media = []) =>
  sessionRequest(`/chat/conversations/${id}/messages`, {
    method: 'POST',
    body: { text, media },
  })

/** Mark the thread as read for the current side. */
export const markConversationRead = (id) =>
  sessionRequest(`/chat/conversations/${id}/read`, { method: 'POST', body: {} })

/** Upload a chat image/video file. Returns the URL.
 *  The visitor's own endpoint (/api/chat/upload) — the admin upload door needs
 *  the owner's token and the seller door needs an approved shop, so a buyer
 *  could never use either. */
export const uploadChatImage = async (file) => {
  const formData = new FormData()
  formData.append('file', file)
  const token = getStoredToken()
  const res = await fetch('/api/chat/upload', {
    method: 'POST',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...deviceHeaders(),
    },
    body: formData,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.error || err.message || 'Не вдалося завантажити файл')
  }
  const data = await res.json()
  return data.url
}

/** Add or replace a reaction on a message. The server returns the fresh list. */
export const addReaction = (conversationId, messageId, emoji) =>
  sessionRequest(`/chat/conversations/${conversationId}/messages/${messageId}/react`, {
    method: 'POST',
    body: { emoji },
  })

/** Take the visitor's own reaction off a message. */
export const removeReaction = (conversationId, messageId, emoji) =>
  sessionRequest(`/chat/conversations/${conversationId}/messages/${messageId}/react`, {
    method: 'DELETE',
    body: { emoji },
  })
