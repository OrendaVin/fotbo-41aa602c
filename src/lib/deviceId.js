// The browser's own name for itself.
//
// A random id created once per browser and kept in its storage. The server
// combines it with the User-Agent into a short one-way key, so the owner can
// close the site to ONE browser installation — not to everyone who happens to
// use Chrome on Windows.
//
// This is not app data: nothing about the visitor is stored here, only a random
// handle the server already knows. Clearing the browser's storage gives a new
// handle, which is exactly why a device block is a convenience, not a wall.

const KEY = 'bp_device_id'

function randomId() {
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** The id of this browser, created on first use. '' when storage is closed. */
export function getDeviceId() {
  try {
    const stored = localStorage.getItem(KEY)
    if (stored && stored.length >= 16) return stored
    const fresh = randomId()
    localStorage.setItem(KEY, fresh)
    return fresh
  } catch {
    return ''
  }
}

/** The header every request to the server carries, so it knows the device. */
export function deviceHeaders() {
  const id = getDeviceId()
  return id ? { 'X-Device-Id': id } : {}
}
