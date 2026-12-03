// Copying a value to the clipboard, with a fallback for browsers that do not
// expose the async Clipboard API (older Safari, or a page served over plain
// http). Returns true only when the text really landed in the clipboard, so the
// caller can show «Номер скопійовано» honestly instead of always claiming it.

export async function copyText(value) {
  const text = String(value ?? '')
  if (!text) return false

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to the legacy path below.
  }

  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.top = '-1000px'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    area.setSelectionRange(0, text.length)
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

/** "5355571416841005" → "5355 5714 1684 1005" — grouped in fours for reading
 *  a card number aloud. Anything that is not 16 digits is left as it came. */
export function groupCardNumber(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  if (digits.length !== 16) return String(value ?? '').trim()
  return digits.replace(/(.{4})/g, '$1 ').trim()
}
