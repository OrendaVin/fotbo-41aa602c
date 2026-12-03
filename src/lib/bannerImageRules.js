// ── ONE PICTURE, JUDGED BY WHAT IT IS — the rules every banner upload obeys ──
//
// «Банерна реклама» → «Додати банер» → «Зображення банера» takes ONE file, and
// that file is the advertisement a visitor will see. So the question «may this
// file become a banner?» must have exactly ONE answer, given by ONE module, and
// the same answer must be given twice:
//
//   before the upload   the panel refuses a wrong file at once — no 15-second
//                       wait to be told «не підходить» (validateBannerImagePick);
//   after the upload    the server refuses it for good, reading the BYTES the
//                       browser sent and never trusting the name
//                       (checkBannerImageUpload → detectBannerImageMime).
//
// WHY THE BYTES AND NOT THE NAME. A file called `banner.png` that actually
// contains an HTML page, a ZIP or a text file is not a banner. The browser's
// own `type` is a claim made by the sender; the first bytes are a fact. The type
// found in the bytes is therefore what gets stored, what gets served back, and
// what decides whether the file is a picture at all — which is what stops a
// forged «picture» from being streamed later to the panel as something the
// browser might run.
//
// WHY THIS FILE HAS NO `fs` IN IT. It is imported by the browser too (the form's
// own pre-check), so it stays pure: bytes in, verdict out. Reading the file from
// disk is the server's job (server.js), and it hands the first bytes here.
//
// THE PLACE STILL OWNS THE SIZE. Nothing here decides what size a banner is
// drawn at — that belongs to the advertising place (src/lib/bannerSize.js). What
// this module adds is the one honest hint an advertiser needs before making a
// picture: the place's own proportion (`slotRatioHint`), and a warning — never a
// refusal — when the file's proportion is far from it (`imageRatioFit`), because
// the site shows the whole picture instead of cropping it and the owner should
// know about the bands at the sides before paying for the place.

import { proportionLabel } from './bannerSize.js'

const text = (value) => (value == null ? '' : String(value).trim())

const MB = 1024 * 1024

/**
 * The ceiling on a banner file, whatever the form's settings row says.
 *
 * `bannerFormSettings.maxFileSizeMb` is the owner's number (8 MB by default);
 * this is the hard stop above it. A hand-edited settings row asking for 500 MB
 * would otherwise let one upload fill the disk and the panel's memory, and a
 * banner never needs anything near it.
 */
export const BANNER_IMAGE_MAX_MB = 25

/** How much of the file the dimension reader is given — enough for any SOF. */
export const IMAGE_HEAD_BYTES = 512 * 1024

/**
 * The formats a banner may be, and the extensions each one answers to.
 *
 * JPG/JPEG, PNG and WEBP are the brief's three; GIF stays because the owner's
 * own settings row already allows it and the earlier form accepted it — taking
 * a working format away would break something that runs today.
 */
export const BANNER_IMAGE_FORMATS = [
  { mime: 'image/jpeg', extensions: ['.jpg', '.jpeg'] },
  { mime: 'image/png', extensions: ['.png'] },
  { mime: 'image/webp', extensions: ['.webp'] },
  { mime: 'image/gif', extensions: ['.gif'] },
]

/** Every supported extension → the type it stands for. */
export const BANNER_IMAGE_EXTENSIONS = BANNER_IMAGE_FORMATS.reduce((all, format) => {
  format.extensions.forEach((extension) => {
    all[extension] = format.mime
  })
  return all
}, {})

const SUPPORTED_MIME = BANNER_IMAGE_FORMATS.map((format) => format.mime)

/** «image/jpg» is a name some phones send for a JPEG — normalise it once. */
function normalizeMime(value) {
  const mime = text(value).toLowerCase()
  if (mime === 'image/jpg' || mime === 'image/pjpeg') return 'image/jpeg'
  return mime
}

/** The extension of a file name, lowercase with the dot — or ''. */
export function imageExtension(name) {
  const raw = text(name).replace(/\\/g, '/')
  const base = raw.slice(raw.lastIndexOf('/') + 1)
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot).toLowerCase() : ''
}

/** The type a file NAME stands for, or '' when the extension is not supported. */
export function mimeOfImageName(name) {
  return BANNER_IMAGE_EXTENSIONS[imageExtension(name)] || ''
}

/** «JPG» / «PNG» — how a type is printed to a person. */
export function imageFormatLabel(mime) {
  const value = normalizeMime(mime)
  if (value === 'image/jpeg') return 'JPG'
  const subtype = value.split('/')[1] || ''
  return subtype ? subtype.toUpperCase() : ''
}

/**
 * The file's name as a person may see it: no folders, no control characters,
 * nothing that could be mistaken for a path, at most 200 characters.
 */
export function imageDisplayName(name) {
  const raw = text(name).replace(/\\/g, '/')
  const base = raw
    .slice(raw.lastIndexOf('/') + 1)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
  return (base || 'банер').slice(0, 200)
}

// ---------------------------------------------------------------------------
// The limits, in one record
// ---------------------------------------------------------------------------

/**
 * Everything a screen or a route needs to judge a file, built from the settings
 * row (`db.json` → `bannerFormSettings`) — the owner's own numbers, never a
 * second copy of them.
 *
 * `formats` keeps the ORDER the settings list them in, so the hint under the
 * field reads «PNG, JPEG, WEBP, GIF» exactly as the owner configured it.
 */
export function bannerImageRules(source = {}) {
  const row = Array.isArray(source) ? source[0] || {} : source && typeof source === 'object' ? source : {}

  const requested = Array.isArray(row.allowedMimeTypes)
    ? row.allowedMimeTypes.map(normalizeMime).filter(Boolean)
    : []
  const allowed = requested.length ? requested.filter((mime) => SUPPORTED_MIME.includes(mime)) : [...SUPPORTED_MIME]
  // A settings row that allows formats this module cannot verify (an SVG, say)
  // must not silently open the door: the verified formats are the ceiling.
  const allowedMimeTypes = allowed.length ? Array.from(new Set(allowed)) : [...SUPPORTED_MIME]

  const requestedMb = Number(row.maxFileSizeMb)
  const maxFileSizeMb =
    Number.isFinite(requestedMb) && requestedMb > 0
      ? Math.min(Math.round(requestedMb * 10) / 10, BANNER_IMAGE_MAX_MB)
      : 8

  const requestedMinWidth = Number(row.minImageWidth)
  const minImageWidth = Number.isFinite(requestedMinWidth) && requestedMinWidth > 0 ? Math.round(requestedMinWidth) : 600

  const formats = allowedMimeTypes.map((mime) => ({
    mime,
    label: imageFormatLabel(mime),
    extensions: BANNER_IMAGE_FORMATS.find((format) => format.mime === mime)?.extensions || [],
  }))
  const formatsLabel = formats.map((format) => format.label).join(', ')

  return {
    allowedMimeTypes,
    formats,
    // What `<input accept="…">` is given: the types AND their extensions, so a
    // phone's file picker offers exactly the files the server will take.
    accept: Array.from(new Set([...allowedMimeTypes, ...formats.flatMap((format) => format.extensions)])).join(','),
    formatsLabel,
    extensionsLabel: formats.flatMap((format) => format.extensions).join(', '),
    maxFileSizeMb,
    maxBytes: Math.round(maxFileSizeMb * MB),
    hardMaxFileSizeMb: BANNER_IMAGE_MAX_MB,
    minImageWidth,
    formatMessage: `Формат не підходить. Дозволені: ${formatsLabel || 'JPG, PNG, WEBP'}.`,
    sizeMessage: (sizeMb) =>
      `Файл завеликий: ${Number(sizeMb || 0).toFixed(1)} МБ. Максимум — ${maxFileSizeMb} МБ.`,
    brokenMessage: 'Це не зображення: вміст файлу не відповідає жодному підтримуваному формату.',
    damagedMessage: 'Не вдалося прочитати розміри зображення — можливо, файл пошкоджений.',
  }
}

/** The defaults, for a caller that has no settings row at hand. */
export const DEFAULT_BANNER_IMAGE_RULES = bannerImageRules({})

const asRules = (source) =>
  source && Array.isArray(source.allowedMimeTypes) && source.maxBytes ? source : bannerImageRules(source)

// ---------------------------------------------------------------------------
// What the bytes are
// ---------------------------------------------------------------------------

const bytesOf = (head) => (head && typeof head.length === 'number' ? head : [])

const at = (bytes, index) => Number(bytes[index]) || 0

const u16be = (bytes, index) => (at(bytes, index) << 8) | at(bytes, index + 1)
const u32be = (bytes, index) =>
  ((at(bytes, index) << 24) | (at(bytes, index + 1) << 16) | (at(bytes, index + 2) << 8) | at(bytes, index + 3)) >>> 0
const u16le = (bytes, index) => at(bytes, index) | (at(bytes, index + 1) << 8)
const u24le = (bytes, index) => at(bytes, index) | (at(bytes, index + 1) << 8) | (at(bytes, index + 2) << 16)

/** Four characters at `index`, for the container names («RIFF», «WEBP»). */
function tag(bytes, index, length = 4) {
  let out = ''
  for (let i = 0; i < length; i += 1) {
    const code = at(bytes, index + i)
    if (!code) return ''
    out += String.fromCharCode(code)
  }
  return out
}

/**
 * The type read out of the file itself.
 *
 *   JPEG   FF D8 FF
 *   PNG    89 50 4E 47 0D 0A 1A 0A
 *   WEBP   «RIFF» … «WEBP»
 *   GIF    «GIF87a» / «GIF89a»
 *
 * Anything else is not one of the formats this shop accepts, whatever the file
 * is called.
 */
export function detectBannerImageMime(head) {
  const bytes = bytesOf(head)
  if (bytes.length < 12) return ''
  if (at(bytes, 0) === 0xff && at(bytes, 1) === 0xd8 && at(bytes, 2) === 0xff) return 'image/jpeg'
  if (
    at(bytes, 0) === 0x89 &&
    at(bytes, 1) === 0x50 &&
    at(bytes, 2) === 0x4e &&
    at(bytes, 3) === 0x47 &&
    at(bytes, 4) === 0x0d &&
    at(bytes, 5) === 0x0a &&
    at(bytes, 6) === 0x1a &&
    at(bytes, 7) === 0x0a
  ) {
    return 'image/png'
  }
  if (tag(bytes, 0) === 'RIFF' && tag(bytes, 8) === 'WEBP') return 'image/webp'
  const gif = tag(bytes, 0, 6)
  if (gif === 'GIF87a' || gif === 'GIF89a') return 'image/gif'
  return ''
}

// ---------------------------------------------------------------------------
// How big the picture is
// ---------------------------------------------------------------------------

/** A PNG carries its size in the IHDR chunk, always first. */
function pngSize(bytes) {
  if (tag(bytes, 12, 4) !== 'IHDR') return null
  const width = u32be(bytes, 16)
  const height = u32be(bytes, 20)
  return width && height ? { width, height } : null
}

/**
 * A JPEG is a chain of segments; the size lives in the first «start of frame».
 * Walking them is the only way — a photo with a big EXIF block hides its SOF
 * hundreds of bytes in, and one with an embedded thumbnail has TWO of them, the
 * first being the thumbnail's. `SOF` inside the thumbnail is not reached because
 * the walk skips segment bodies by their own length.
 */
function jpegSize(bytes) {
  let index = 2
  const length = bytes.length
  while (index + 9 < length) {
    if (at(bytes, index) !== 0xff) {
      index += 1
      continue
    }
    let marker = at(bytes, index + 1)
    // Fill bytes: any number of 0xFF may precede a marker.
    while (marker === 0xff && index + 2 < length) {
      index += 1
      marker = at(bytes, index + 1)
    }
    // Standalone markers carry no length.
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      index += 2
      continue
    }
    // The scan begins here: no frame header was found, so the file is odd.
    if (marker === 0xda || marker === 0xd9) return null
    const segment = u16be(bytes, index + 2)
    if (segment < 2) return null
    const isFrame =
      marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isFrame) {
      const height = u16be(bytes, index + 5)
      const width = u16be(bytes, index + 7)
      return width && height ? { width, height } : null
    }
    index += 2 + segment
  }
  return null
}

/** A WEBP is a RIFF container; three of its chunks carry the size. */
function webpSize(bytes) {
  const chunk = tag(bytes, 12, 4)
  if (chunk === 'VP8 ') {
    // Lossy: 3-byte start code, then width and height as 14-bit values.
    const width = u16le(bytes, 26) & 0x3fff
    const height = u16le(bytes, 28) & 0x3fff
    return width && height ? { width, height } : null
  }
  if (chunk === 'VP8L') {
    // Lossless: 14 bits of width, 14 bits of height, then flags.
    const bits = u24le(bytes, 21) | (at(bytes, 24) << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8X') {
    // Extended: the canvas, stored as size minus one in 24 bits each.
    return { width: u24le(bytes, 24) + 1, height: u24le(bytes, 27) + 1 }
  }
  return null
}

/** A GIF states its size in the logical screen descriptor, right after the header. */
function gifSize(bytes) {
  const width = u16le(bytes, 6)
  const height = u16le(bytes, 8)
  return width && height ? { width, height } : null
}

/**
 * The picture's own pixels, read from its first bytes — `{ width, height }`, or
 * `{ width: 0, height: 0 }` when the file cannot be read as one.
 *
 * This is the number the banner STORES (`imageWidth` / `imageHeight`): what the
 * advertiser really sent, as opposed to the size the place draws it at. Reading
 * it here rather than in the browser means a save can never carry a made-up
 * size, and a file the browser could not decode is still described correctly.
 */
export function imageSizeOfBuffer(head) {
  const bytes = bytesOf(head)
  const empty = { width: 0, height: 0 }
  // Enough bytes for the signature; each reader below reports «unknown» rather
  // than inventing a number when its own header is cut short.
  if (bytes.length < 12) return empty
  const mime = detectBannerImageMime(bytes)
  let size = null
  try {
    if (mime === 'image/png') size = pngSize(bytes)
    else if (mime === 'image/jpeg') size = jpegSize(bytes)
    else if (mime === 'image/webp') size = webpSize(bytes)
    else if (mime === 'image/gif') size = gifSize(bytes)
  } catch {
    size = null
  }
  if (!size || !Number(size.width) || !Number(size.height)) return empty
  return { width: Math.round(size.width), height: Math.round(size.height) }
}

// ---------------------------------------------------------------------------
// The two verdicts
// ---------------------------------------------------------------------------

/**
 * A file the panel has just been handed, BEFORE a byte is sent.
 *
 * Returns `{ ok, error }` with the sentence already written — the field prints
 * it as it stands. This cannot prove the file is a picture (the browser has not
 * read it yet); it only refuses what is certainly wrong: a format the settings
 * do not allow, or a file over the limit. The server has the last word.
 */
export function validateBannerImagePick(file, settings = {}) {
  const rules = asRules(settings)
  if (!file) return { ok: false, error: 'Оберіть файл зображення.' }

  const declaredType = normalizeMime(file.type)
  const declaredName = mimeOfImageName(file.name)
  const candidate = declaredType || declaredName

  if (!candidate) return { ok: false, error: rules.formatMessage }
  if (!rules.allowedMimeTypes.includes(candidate)) return { ok: false, error: rules.formatMessage }

  const size = Number(file.size) || 0
  if (size > rules.maxBytes) {
    return { ok: false, error: rules.sizeMessage(size / MB) }
  }
  return { ok: true, error: '' }
}

/**
 * A file multer has just written to disk, judged for good.
 *
 * `file` is `{ originalName, filename, size, head }` — `head` being the first
 * bytes of the file (`IMAGE_HEAD_BYTES` is enough for both the signature and the
 * frame header, even behind a large EXIF block).
 *
 * Returns `{ ok: true, mimeType, size, width, height, name }` for a real picture
 * — `mimeType` being the type found in the bytes, never the one claimed — or
 * `{ ok: false, error }` with the sentence to show. The caller DELETES the file
 * when it is refused, so nothing unusable stays in the folder.
 */
export function checkBannerImageUpload(file = {}, settings = {}) {
  const rules = asRules(settings)
  const size = Number(file.size) || 0

  if (!size) return { ok: false, error: 'Файл порожній — оберіть зображення ще раз.' }
  if (size > rules.maxBytes) return { ok: false, error: rules.sizeMessage(size / MB) }

  const name = text(file.originalName) || text(file.filename)
  const declared = mimeOfImageName(name)
  // The picker already refused an unsupported extension; this catches a request
  // that never went through the picker at all.
  if (declared && !rules.allowedMimeTypes.includes(declared)) return { ok: false, error: rules.formatMessage }

  const detected = detectBannerImageMime(file.head)
  if (!detected) return { ok: false, error: rules.brokenMessage }
  if (!rules.allowedMimeTypes.includes(detected)) return { ok: false, error: rules.formatMessage }

  // The name and the content must agree: a PNG renamed to `.jpg` would be
  // served under a type it is not, and the advertiser would blame the site for
  // a picture that «did not load».
  if (declared && declared !== detected) {
    return {
      ok: false,
      error: `Файл називається ${imageExtension(name)}, а вміст — ${imageFormatLabel(
        detected
      )}. Збережіть макет у його справжньому форматі.`,
    }
  }

  const size2 = imageSizeOfBuffer(file.head)
  if (!size2.width || !size2.height) return { ok: false, error: rules.damagedMessage }

  return {
    ok: true,
    error: '',
    mimeType: detected,
    size,
    width: size2.width,
    height: size2.height,
    name: imageDisplayName(name),
  }
}

/**
 * The sentence for a multer failure, in words a person understands — the same
 * shape `server-receipts.js` uses for its slips.
 */
export function bannerImageUploadError(error, settings = {}) {
  const rules = asRules(settings)
  if (!error) return ''
  if (error.code === 'LIMIT_FILE_SIZE') return rules.sizeMessage(rules.maxFileSizeMb)
  if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
    return 'Завантажте один файл зображення.'
  }
  return text(error.message) || 'Не вдалося завантажити файл.'
}

// ---------------------------------------------------------------------------
// Where the picture may point
// ---------------------------------------------------------------------------

/**
 * A stored picture address → the reason it cannot be one, or '' when it is fine.
 *
 * A banner shows a picture this site serves (`/uploads/<file>`) or one on an
 * addressed server (`http(s)://…`), and nothing else: a `javascript:` address in
 * an `<img src>` is a script waiting for a careless page, and a bare word is a
 * broken frame nobody can explain later.
 */
export function imageRefProblem(value) {
  const raw = text(value)
  if (!raw) return ''
  if (/^https?:\/\/[^\s]+$/i.test(raw)) return ''
  if (/^\/uploads\/[\w.-]+$/.test(raw)) return ''
  return 'Посилання на зображення має бути файлом, завантаженим на сайт.'
}

// ---------------------------------------------------------------------------
// The proportion an advertiser is asked for
// ---------------------------------------------------------------------------

/**
 * The place's own proportion in words — what the advertiser should design:
 * «Рекомендований макет — 1200 × 200 px, пропорція 6:1.»
 */
export function slotRatioHint(size = {}) {
  const width = Number(size?.width) || 0
  const height = Number(size?.height) || 0
  if (!width || !height) return { width: 0, height: 0, ratioLabel: '', text: '' }
  const ratioLabel = proportionLabel(width, height)
  return {
    width,
    height,
    ratioLabel,
    text: `Рекомендований макет — ${width} × ${height} px, пропорція ${ratioLabel}.`,
  }
}

/**
 * How the uploaded creative fits the place it stands in.
 *
 * A WARNING, never a refusal: a picture whose proportion differs from the
 * place's is scaled down and shown whole (every strip is drawn with
 * `object-contain`), so the advert still runs — the owner just ought to know
 * before the advertiser asks why there are bands at the sides.
 *
 * `tolerance` is how much drift is still «close enough»: a fifth of the place's
 * proportion, which is the point where the bands become visible.
 */
export function imageRatioFit(image = {}, place = {}, options = {}) {
  const tolerance = Number(options.tolerance) > 0 ? Number(options.tolerance) : 0.2
  const width = Number(image?.imageWidth ?? image?.width) || 0
  const height = Number(image?.imageHeight ?? image?.height) || 0
  const placeWidth = Number(place?.width) || 0
  const placeHeight = Number(place?.height) || 0
  if (!width || !height || !placeWidth || !placeHeight) return { level: 'none', message: '', drift: 0 }

  const imageRatio = width / height
  const placeRatio = placeWidth / placeHeight
  const drift = Math.abs(imageRatio - placeRatio) / placeRatio

  if (drift > tolerance) {
    return {
      level: 'warn',
      drift,
      message: `Пропорція макета ${width} × ${height} помітно відрізняється від пропорції місця ${placeWidth} × ${placeHeight}. Картинка не обріжеться, але по краях будуть поля.`,
    }
  }
  return { level: 'ok', drift, message: 'Пропорція макета збігається з місцем.' }
}

/** The picture is narrower than the form's own minimum — a soft warning only. */
export function imageWidthWarning(width, settings = {}) {
  const rules = asRules(settings)
  const value = Number(width) || 0
  if (!value || !rules.minImageWidth || value >= rules.minImageWidth) return ''
  return `Зображення вужче за ${rules.minImageWidth} px — на великому екрані воно розтягнеться.`
}
