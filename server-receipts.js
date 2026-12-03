// Receipts — the bank slips a buyer attaches to a tariff order.
//
// One module decides everything about a receipt FILE, so no route has to think
// about it twice:
//
//   • WHAT may be attached — JPG, JPEG, PNG or PDF, up to 10 MB;
//   • WHERE it lives — `storage/receipts`, i.e. OUTSIDE `public/`. A bank slip
//     is between the buyer and the owner; it is not a picture on the site, so
//     the only way to it is a guarded route that checks who is asking;
//   • whether the BYTES are what the name claims. A file called `receipt.png`
//     that actually contains HTML is not a receipt: the type is read from the
//     first bytes of the file, and the detected type — never the one the
//     browser claimed — is what gets written into the database and sent back
//     in `Content-Type`. That is what stops a forged slip from being stored
//     and later streamed to the panel as a document the browser might run;
//   • that a file cannot escape its folder. A stored name is always generated
//     by this module (timestamp + random + the allowed extension), and a stored
//     name that is read back from the database passes through `basename`, so a
//     hand-edited row cannot turn into `../../server.js`;
//   • that the folder does not grow forever. A file whose receipt row is gone
//     (an order removed from the panel, a database restored from a backup) is
//     swept on the next start — but only when it is older than the grace
//     window, so a slip that is being uploaded this very second is never
//     touched.
//
// The module keeps no state: every function is called with the catalogue of
// receipts (`db.orderReceipts`) the caller already read.

import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, statSync, unlinkSync } from 'fs'
import { basename, extname, join, sep } from 'path'
import { randomUUID } from 'crypto'

export const RECEIPTS_COLLECTION = 'orderReceipts'

/** The only formats a buyer may attach, and the type each extension means. */
export const RECEIPT_FORMATS = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.pdf': 'application/pdf',
}

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024

/** The sentence a buyer sees when the file is not a receipt at all. */
export const RECEIPT_FORMAT_MESSAGE = 'Формат не підтримується. Прикріпіть JPG, JPEG, PNG або PDF'

/** The type an extension stands for, or '' when the extension is not allowed. */
export function receiptTypeForName(name) {
  const ext = extname(String(name || '')).toLowerCase()
  return RECEIPT_FORMATS[ext] || ''
}

/**
 * A stored type that this shop is willing to send back. Anything else (an old
 * hand-edited row, a value from a backup) is answered as a plain download
 * instead of being echoed into `Content-Type`.
 */
export function allowedReceiptType(mimeType) {
  const value = String(mimeType || '')
  return Object.values(RECEIPT_FORMATS).includes(value) ? value : ''
}

/** The extension a stored file gets: the allowed one, or nothing at all. */
export function receiptExtensionForName(name) {
  const ext = extname(String(name || '')).toLowerCase()
  return RECEIPT_FORMATS[ext] ? ext : ''
}

/**
 * The name a receipt gets on disk. Generated here and nowhere else: it carries
 * no part of what the buyer typed, so no name from the browser can decide where
 * the file lands.
 */
export function receiptStorageName(originalName = 'receipt') {
  const ext = receiptExtensionForName(originalName)
  return `${Date.now()}-${randomUUID().slice(0, 8)}${ext}`
}

/**
 * What the buyer called the file — safe to store, to show and to put in a
 * header: no folders, no control characters, no more than 200 characters.
 */
export function receiptDisplayName(originalName) {
  const raw = String(originalName || 'receipt').replace(/\\/g, '/')
  const name = basename(raw)
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
  return (name || 'receipt').slice(0, 200)
}

/**
 * The type read out of the file itself.
 *
 * JPEG starts with FF D8 FF, PNG with its 8-byte signature, PDF with `%PDF-`.
 * Anything else is not one of the three formats this shop accepts, whatever the
 * file is called.
 */
export function detectReceiptType(buffer) {
  if (!buffer || buffer.length < 5) return ''
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }
  if (buffer.slice(0, 5).toString('latin1') === '%PDF-') return 'application/pdf'
  return ''
}

/** Only the first bytes are needed to know what a file is. */
function headOf(path, bytes = 12) {
  const fd = openSync(path, 'r')
  try {
    const buffer = Buffer.alloc(bytes)
    const read = readSync(fd, buffer, 0, bytes, 0)
    return buffer.slice(0, read)
  } finally {
    closeSync(fd)
  }
}

/**
 * Check a file multer has just written.
 *
 * Returns `{ ok: true, mimeType, size, name }` for a real receipt — `mimeType`
 * being the type found in the bytes — or `{ ok: false, error }` with the
 * sentence to show the buyer. The caller deletes the file when it is refused.
 */
export function verifyReceiptFile(file) {
  if (!file || !file.path) return { ok: false, error: 'Файл квитанції не отримано' }

  const declared = receiptTypeForName(file.originalname) || receiptTypeForName(file.filename || '')
  if (!declared) return { ok: false, error: RECEIPT_FORMAT_MESSAGE }

  let size = 0
  try {
    size = statSync(file.path).size
  } catch (error) {
    return { ok: false, error: 'Файл квитанції не зберігся — спробуйте ще раз' }
  }
  if (!size) return { ok: false, error: 'Файл порожній — прикріпіть квитанцію ще раз' }
  if (size > RECEIPT_MAX_BYTES) {
    return {
      ok: false,
      error: `Файл завеликий. Максимум ${Math.round(RECEIPT_MAX_BYTES / (1024 * 1024))} МБ`,
    }
  }

  let detected = ''
  try {
    detected = detectReceiptType(headOf(file.path))
  } catch (error) {
    return { ok: false, error: 'Не вдалося прочитати файл — прикріпіть квитанцію ще раз' }
  }
  if (!detected) return { ok: false, error: RECEIPT_FORMAT_MESSAGE }

  // A PDF is never a picture and a picture is never a PDF, whatever the name
  // says: a JPG renamed to `.pdf` is refused, and so is a PNG renamed to `.jpg`.
  const declaredIsImage = declared !== 'application/pdf'
  const detectedIsImage = detected !== 'application/pdf'
  if (declaredIsImage !== detectedIsImage) return { ok: false, error: RECEIPT_FORMAT_MESSAGE }

  return {
    ok: true,
    mimeType: detected,
    size,
    name: receiptDisplayName(file.originalname),
  }
}

/**
 * The full path of a stored receipt — or null when the stored name cannot
 * possibly be a file of ours. `basename` is what makes a hand-edited
 * `fileName` in the database harmless.
 */
export function safeReceiptPath(dir, fileName) {
  const name = basename(String(fileName || ''))
  if (!name || name === '.' || name === '..' || name.includes(sep) || name.includes('/')) return null
  return join(dir, name)
}

/** Remove a receipt file. Never throws: a missing file is not an error. */
export function removeReceiptFile(dir, fileName) {
  const path = safeReceiptPath(dir, fileName)
  if (!path || !existsSync(path)) return false
  try {
    unlinkSync(path)
    return true
  } catch (error) {
    return false
  }
}

/** The message for a multer error, in words a buyer understands. */
export function receiptUploadErrorMessage(error) {
  if (!error) return ''
  if (error.code === 'LIMIT_FILE_SIZE') {
    return `Файл завеликий. Максимум ${Math.round(RECEIPT_MAX_BYTES / (1024 * 1024))} МБ`
  }
  if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
    return 'Прикріпіть один файл квитанції'
  }
  return String(error.message || 'Не вдалося завантажити файл')
}

/**
 * Files in the receipts folder that no row points at any more.
 *
 * Only files older than `graceMs` are considered: a name is written by multer a
 * moment before its row is saved, so a slip uploaded right now must never be
 * mistaken for garbage. Returns what was removed, so the caller can log it.
 */
export function sweepOrphanReceipts(dir, receipts, { graceMs = 60 * 60 * 1000, now = Date.now() } = {}) {
  const removed = []
  if (!dir || !existsSync(dir)) return removed

  const known = new Set(
    (Array.isArray(receipts) ? receipts : [])
      .map((row) => basename(String(row?.fileName || '')))
      .filter(Boolean)
  )

  let names = []
  try {
    names = readdirSync(dir)
  } catch (error) {
    return removed
  }

  for (const name of names) {
    if (known.has(name)) continue
    const path = safeReceiptPath(dir, name)
    if (!path) continue
    try {
      const info = statSync(path)
      if (!info.isFile()) continue
      if (now - info.mtimeMs < graceMs) continue
      unlinkSync(path)
      removed.push(name)
    } catch (error) {
      /* a file another process is holding stays for the next sweep */
    }
  }
  return removed
}

/** Read a receipt back, for a self-check: the bytes, the type and the size. */
export function readReceiptHead(dir, fileName) {
  const path = safeReceiptPath(dir, fileName)
  if (!path || !existsSync(path)) return null
  const head = readFileSync(path).subarray(0, 12)
  return { path, mimeType: detectReceiptType(head), size: statSync(path).size }
}
