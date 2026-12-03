// ── The banner form's client — one service for the panel and the page ──────
//
// Everything that talks to `/api/banner-form…` goes through this file, so no
// screen ever builds an address, a header or an error message of its own:
//
//   loadBannerFormOptions()     the places of the site, the upload limits and the
//                               vocabulary of the six statuses
//   listBanners()               every banner as it stands right now, with counts
//   saveBanner(input)           create a draft or publish it in one move
//   editBanner(id, input)       change the form's fields, keeping the banner's state
//   actOnBanner(id, action)     publish · prepare · pause · resume · unpublish
//                               · archive · restore
//   checkBannerReadiness(id)    may THIS stored banner be published? (the gate)
//   prepareBanner(id)           run the gate and record «Готовий до публікації»
//                               — the site shows nothing until «Опублікувати»
//   loadBannerHistory(id)       the change log of one banner
//   sweepExpiredBanners()       record the periods that ran out (the site is
//                               already correct without it — this writes the line
//                               in the history)
//   tickBannerLifecycle()       run the automation's tick NOW (part 7.4): the same
//                               plan, the same markers, nothing done twice
//   loadBannerLifecycleStatus() is the clock alive, when did it last look?
//   liveBanners(target)         PUBLIC: what a page shows at this moment
//
// WHY THE RULES ARE NOT HERE. «Is this banner live?», «does it belong on that
// page?» and «is this submission valid?» are answered in
// src/lib/bannerSchedule.js, which the server imports too. This file only moves
// bytes and turns a refusal into something a screen can print under the right
// field.
//
// A REFUSAL CARRIES ITS FIELDS. The server answers a bad save with
// `{ error, errors: { title: '…', slotKey: '…' } }`; that shape reaches the form
// as `error.fields`, so the message appears under the input that caused it
// instead of in one faceless red bar.

import { authHeader, apiRequest } from './api.js'

const BASE = '/banner-form'

/**
 * A failed call, with the server's own reason kept.
 *
 * `status` lets a screen tell «session over» (401) from «a field is wrong» (400),
 * and `fields` puts each message under its own input.
 */
function normalizeError(error) {
  const raw = String(error?.message || '')
  const statusMatch = raw.match(/\((\d{3})\)/)
  const status = Number(statusMatch?.[1] || 0)
  const jsonStart = raw.indexOf('{')
  let payload = null
  if (jsonStart >= 0) {
    try {
      payload = JSON.parse(raw.slice(jsonStart))
    } catch {
      payload = null
    }
  }

  const wrapped = new Error(
    payload?.error ||
      (status === 401
        ? 'Сесія панелі завершилася — увійдіть у панель ще раз.'
        : /Failed to fetch|NetworkError/i.test(raw)
          ? 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
          : 'Не вдалося виконати запит. Спробуйте ще раз.')
  )
  wrapped.status = status
  wrapped.fields = payload?.errors || {}
  wrapped.payload = payload
  return wrapped
}

async function call(path, options = {}) {
  try {
    return await apiRequest(`${BASE}${path}`, options)
  } catch (error) {
    throw normalizeError(error)
  }
}

/**
 * A call to a route that is NOT under `/api/banner-form` — the automation's own
 * two doors (`/api/banner-lifecycle/*`), which the server registers above the
 * generic guard because they are not a collection.
 */
async function rootCall(path, options = {}) {
  try {
    return await apiRequest(path, options)
  } catch (error) {
    throw normalizeError(error)
  }
}

const jsonBody = (body) => ({
  method: 'POST',
  headers: { ...authHeader(), 'Content-Type': 'application/json' },
  body: JSON.stringify(body || {}),
})

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

/** The places of the site, the upload limits and the six statuses. */
export const loadBannerFormOptions = () => call('/options', { headers: authHeader() })

/** Every banner, newest first, plus how many stand in each state. */
export const listBanners = () => call('/banners', { headers: authHeader() })

/**
 * Create a banner.
 * `publish: true` publishes it now (or schedules it, if its start is ahead).
 */
export const saveBanner = (input) => call('/banners', jsonBody(input))

/** Change the form's fields of an existing banner. Its state is not touched. */
export const editBanner = (id, input) =>
  call(`/banners/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(input || {}),
  })

/** publish · prepare · pause · resume · unpublish · archive · restore — one move, written into the history. */
export const actOnBanner = (id, action) =>
  call(`/banners/${encodeURIComponent(id)}/actions/${encodeURIComponent(action)}`, {
    method: 'POST',
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: '{}',
  })

/**
 * Check a STORED banner against the publication gate — every fact, its value and
 * the sentence that says what to fix.
 *
 * The gate is the server's (src/lib/bannerPublishGate.js), so the answer here is
 * what «Опублікувати» will really say. Reading only: a banner that is not ready
 * is not touched by asking.
 */
export const checkBannerReadiness = (id) =>
  call(`/banners/${encodeURIComponent(id)}/readiness`, { headers: authHeader() })

/**
 * «Перевірити готовність» — run the gate and, when it passes, write the verdict
 * into the banner as the state «Готовий до публікації».
 *
 * It does NOT put anything on the site: a publication stays a separate decision
 * (`actOnBanner(id, 'publish')`). A banner that is not ready answers 400 with
 * `errors` keyed by field and `checks` naming every unmet condition.
 */
export const prepareBanner = (id) => actOnBanner(id, 'prepare')

/**
 * Remove a banner for good.
 *
 * The server refuses anything that ever stood on a page or behind a payment
 * (409, with the sentence that says to archive it instead), so this is safe to
 * call from a single button: the row either disappears or the owner is told why
 * it stays. `deleteRefusal` in the row already hides the button where the answer
 * is known in advance.
 */
export const deleteBanner = (id) =>
  call(`/banners/${encodeURIComponent(id)}`, { method: 'DELETE', headers: authHeader() })

/** The change log of one banner, newest first. */
export const loadBannerHistory = (id) =>
  call(`/banners/${encodeURIComponent(id)}/history`, { headers: authHeader() })

/** Record the periods that ran out. Idempotent — safe to call on every open. */
export const sweepExpiredBanners = () =>
  call('/sweep', { method: 'POST', headers: { ...authHeader(), 'Content-Type': 'application/json' }, body: '{}' })

// ---------------------------------------------------------------------------
// The clock (part 7.4)
// ---------------------------------------------------------------------------

/**
 * Ask the automation to run NOW — the very tick the server performs every minute
 * (`POST /api/banner-lifecycle/tick`).
 *
 * It is the same plan, the same markers and the same history lines, so pressing
 * it cannot start or finish anything twice: a banner whose window already opened
 * has its marker and is skipped. What it buys the owner is impatience — a date
 * that just came into effect, or a payment just confirmed, need not wait for the
 * next minute.
 */
export const tickBannerLifecycle = () =>
  rootCall('/banner-lifecycle/tick', {
    method: 'POST',
    headers: { ...authHeader(), 'Content-Type': 'application/json' },
    body: '{}',
  })

/**
 * Is the clock alive, when did it last look, and how many campaigns has it moved?
 *
 * Reading only. The panel prints «остання перевірка 12:03» from it, so an owner
 * who wonders whether the automation is running gets an answer without opening
 * a log file he has no terminal for.
 */
export const loadBannerLifecycleStatus = () => rootCall('/banner-lifecycle/status', { headers: authHeader() })

// ---------------------------------------------------------------------------
// Public page
// ---------------------------------------------------------------------------

/**
 * What a page shows right now.
 *
 * `target` is `{ pageId, pageType, path }` — exactly what the panel's page list
 * knows about an address. Returns `{ banners: { slotKey: banner }, entries }`,
 * and an empty object is a perfectly valid answer: nothing paid, nothing drawn.
 */
export async function liveBanners(target = {}) {
  const query = new URLSearchParams()
  if (target.pageId) query.set('pageId', target.pageId)
  if (target.pageType) query.set('pageType', target.pageType)
  if (target.path) query.set('path', target.path)
  const suffix = query.toString() ? `?${query}` : ''
  try {
    return await apiRequest(`${BASE}/live${suffix}`, { headers: {} })
  } catch {
    // A page that cannot reach the API must still draw: no banners is a valid
    // answer, and an exception on a public page is not.
    return { banners: {}, entries: [], now: new Date().toISOString() }
  }
}

// ---------------------------------------------------------------------------
// The uploaded picture
// ---------------------------------------------------------------------------

/**
 * The picture's own pixel size, read in the browser before anything is uploaded.
 *
 * The form needs it for two things: to store what the advertiser really sent
 * (the place's size is the display, not the file), and to warn when the
 * proportion does not match the place. A GIF or an SVG that the browser cannot
 * decode simply reports 0 × 0 and the banner is saved without the numbers.
 */
export function measureImageFile(file) {
  return new Promise((resolve) => {
    if (!file || typeof URL === 'undefined') return resolve({ width: 0, height: 0 })
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: image.naturalWidth || 0, height: image.naturalHeight || 0 })
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      resolve({ width: 0, height: 0 })
    }
    image.src = url
  })
}

/**
 * Upload one creative through the banner's own door.
 *
 * The address is `/api/banner-form/image`, NOT the generic `/api/upload`: that
 * one accepts 250 MB and videos for the shop's product photos, while a banner
 * has its own rules — the formats and the ceiling from the form's settings row,
 * and a check of the file's BYTES, so a renamed text file can never be stored as
 * a picture (src/lib/bannerImageRules.js, server.js).
 *
 * The answer carries what the server measured: the type it really found and the
 * picture's own pixels. Those numbers are what the banner stores — the browser
 * cannot decode every file, and a save should never carry a size nobody checked.
 *
 * ONE picture for every screen: there is no second «mobile» upload anywhere in
 * this form, because the site scales the same file down (task 5).
 */
export async function uploadBannerImage(file) {
  const form = new FormData()
  form.append('file', file)

  let response
  try {
    response = await fetch('/api/banner-form/image', {
      method: 'POST',
      headers: authHeader(),
      body: form,
    })
  } catch {
    throw new Error('Немає зв’язку із сервером — файл не завантажено.')
  }

  const data = await response.json().catch(() => null)
  if (response.status === 401) {
    throw new Error('Сесія панелі завершилася — увійдіть у панель ще раз.')
  }
  if (!response.ok || !data?.url) {
    throw new Error(data?.error || 'Не вдалося завантажити файл. Спробуйте менший або іншого формату.')
  }

  return {
    url: data.url,
    filename: data.filename || '',
    // The advertiser's own file name, cleaned by the server, and the weight it
    // reports — both printed back under the thumbnail.
    originalName: data.originalName || String(file.name || ''),
    mimeType: data.mimeType || '',
    size: Number(data.size) || Number(file.size) || 0,
    width: Number(data.width) || 0,
    height: Number(data.height) || 0,
  }
}

export default listBanners
