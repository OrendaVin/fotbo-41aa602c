// Normalizes media coming from two shapes into one list of items:
//   images: [{ url, width, height, avgColor, alt }]  (seeded data)
//   images: ["/uploads/abc.jpg", "/uploads/vid.mp4"] (uploaded in the admin,
//           where the files field stores plain URL strings)
// Each item is { url, type: 'image'|'video', width?, height?, avgColor?, alt? }.
// The type is inferred from the file extension so a video dropped into the
// `images` field still renders as a video, not a broken <img>.

const VIDEO_RE = /\.(mp4|mov|avi|webm)$/i

export function normalizeImage(media) {
  if (!media) return null
  if (typeof media === 'string') {
    return { url: media, type: VIDEO_RE.test(media) ? 'video' : 'image' }
  }
  if (typeof media === 'object' && media.url) {
    return {
      ...media,
      type: VIDEO_RE.test(media.url) ? 'video' : 'image',
    }
  }
  return null
}

export function normalizeMedia(images, videos) {
  const items = []
  ;(Array.isArray(images) ? images : []).forEach((img) => {
    const m = normalizeImage(img)
    if (m) items.push(m)
  })
  ;(Array.isArray(videos) ? videos : []).forEach((v) => {
    const m = normalizeImage(typeof v === 'string' ? v : v && v.url)
    if (m) items.push({ ...m, type: 'video' })
  })
  return items
}

// Every video a listing carries, whatever shape it was saved in: the `video`
// array the seller form and the admin panel write, a single `videoUrl` string,
// or a clip dropped into `images`.
function videoSources(product) {
  if (!product) return []
  const explicit = [
    ...(Array.isArray(product.video) ? product.video : []),
    ...(typeof product.videoUrl === 'string' && product.videoUrl ? [product.videoUrl] : []),
  ]
  const fromImages = (Array.isArray(product.images) ? product.images : []).filter((item) => {
    const url = typeof item === 'string' ? item : item?.url
    return Boolean(url) && VIDEO_RE.test(url)
  })
  return [...explicit, ...fromImages]
}

/** The full gallery of a listing — photos first, then the video(s). */
export function productMedia(product) {
  return normalizeMedia(product?.images, videoSources(product))
}

/** Does this listing have a video? Drives the «Відео» badge on the card. */
export function hasVideoMedia(product) {
  return videoSources(product).some((item) => Boolean(typeof item === 'string' ? item : item?.url))
}
