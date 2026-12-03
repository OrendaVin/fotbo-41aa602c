// How many photos one listing may carry — ONE number for the whole site.
//
// The seller form, the product gallery and the admin moderation view all read
// it from here, so raising the limit is a one-line change and no screen can
// promise a different number from the one the others enforce.

export const MAX_PHOTOS = 8

/** «3 з 8» — the counter shown next to the uploader. */
export const photoCounter = (count) => `${count} з ${MAX_PHOTOS}`

/** How many more photos fit. Never negative. */
export const photosLeft = (count) => Math.max(0, MAX_PHOTOS - count)

/** Is the listing full? Drives the «ліміт вичерпано» notice. */
export const photosFull = (count) => count >= MAX_PHOTOS

/**
 * Keep only the first MAX_PHOTOS photos and drop empty entries, so a listing
 * saved from any screen can never exceed the limit.
 */
export function limitPhotos(list) {
  return (Array.isArray(list) ? list : []).filter(Boolean).slice(0, MAX_PHOTOS)
}

/**
 * The photo set of a listing, checked against the limit.
 * @param {string[]} list
 * @returns {{ ok: boolean, count: number, max: number, reason: string }}
 */
export function checkPhotos(list) {
  const count = (Array.isArray(list) ? list : []).filter(Boolean).length
  if (count === 0) {
    return { ok: false, count, max: MAX_PHOTOS, reason: 'Додайте хоча б одне фото — без нього товар не опублікують' }
  }
  if (count > MAX_PHOTOS) {
    return {
      ok: false,
      count,
      max: MAX_PHOTOS,
      reason: `В об’явленні може бути не більше ${MAX_PHOTOS} фото — зараз ${count}`,
    }
  }
  return { ok: true, count, max: MAX_PHOTOS, reason: '' }
}
