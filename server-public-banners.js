// ── WHAT A PUBLIC PAGE MAY DRAW — one resolution endpoint for the whole site ─
//
//   GET /api/public/banners?path=/catalog?category=boxes&pageId=…&pageType=…
//        public   the places of THAT page and the one banner in each of them
//
// The storefront used to answer this in the browser: it read `adBanners` and
// `adSlots` through the generic collection API and reduced them itself. That put
// the verdict on the visitor's machine — a stale module cache could keep a
// finished banner up, and a check script could never ask the same question the
// page asked. This route is the ONE server-side answer, and the rules behind it
// live in src/lib/bannerVisibility.js, where the panel, the page and the checks
// all read them.
//
// WHAT IT DOES NOT DO. It writes nothing, stores nothing and knows no second
// table: `adBanners` stays the only record of a banner, `adSlots` the only record
// of a place, and the answer is derived on every request, so a banner published
// a second ago is on the next page load. It is not an admin door — the panel
// reads `/api/banner-form/*` and `/api/ad-slots` as before.
//
// WHAT LEAVES HERE IS THE ADVERT, NOT THE PAPERWORK. A picture, a link, the
// creative's pixels, the place's box and the alt text. No price, no order
// number, no owner's note, no refusal list: a visitor asking for a catalogue
// page has no business learning which advertiser is still unpaid. The counts
// stay, because they are numbers about places, not about money.
//
// AN EMPTY ANSWER IS A CORRECT ANSWER. No banner running, every place closed, a
// page the registry does not know — all of them return an empty `banners` map
// with 200, and the page draws nothing at all. A failure (the database could not
// be read) is the only 5xx here, and it says so in one sentence.
//
// PART 7.5 — THE GATE IS HERE, NOT ON THE VISITOR'S MACHINE. Every banner in the
// answer has been re-validated at the moment of the request against the whole
// list: the row exists and is not archived, the owner published it, the clock is
// inside its paid window, its picture is on this disk (`imageExists`, handed in
// below), it names a kind of page the site has, it belongs to THIS page, its
// place stands on THIS page and is switched on, its money was confirmed by the
// existing order pipeline, and it would pass part 7.1's readiness checklist as
// it stands. Anything failing is left out — never repaired, never guessed — so a
// banner cannot leak into another page or another place, and a visitor never
// reads a technical sentence about somebody's unpaid advert.
//
// NOTHING HERE CONFIRMS A PAYMENT. An upload is not money, a click on «я оплатив»
// is not money: the verdict comes from `bannerPaymentVerdict()` over the order
// rows the panel's own pipeline wrote. This route can only say «no».
//
// `Cache-Control: no-store` ON PURPOSE. The paid window is part of the answer:
// a banner that ended at midnight must be gone on the next load, and a proxy is
// not allowed to keep yesterday's advert alive.

import { resolvePublicBanners } from './src/lib/bannerVisibility.js'
// The disk check the publish gate and the scheduler already use: a banner whose
// picture was tidied off the server is a broken frame on a page, so the route
// asks the file system the one question a browser cannot. Imported from the form
// module rather than copied, so «file missing» means the same thing to the panel,
// the clock and the page.
import { imageIsStored } from './server-banner-form.js'

/** The one public address of the banner system. */
export const PUBLIC_BANNERS_PATH = '/api/public/banners'

export function registerPublicBannerRoutes(app, dependencies = {}) {
  const deps = dependencies || {}
  const { readDb, limiter, imageExists } = deps

  if (typeof readDb !== 'function') {
    throw new Error('registerPublicBannerRoutes: readDb is required')
  }

  // A check script may hand in its own answer («every file exists»); the live
  // server falls back to the real disk.
  const fileExists = typeof imageExists === 'function' ? imageExists : imageIsStored

  // Public, so it is counted: a page asks once per load, and a page with four
  // places still asks once.
  const publicLimit =
    typeof limiter === 'function'
      ? limiter({ name: 'public-banners', limit: 900, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()

  app.get(PUBLIC_BANNERS_PATH, publicLimit, (req, res) => {
    try {
      const query = req.query || {}
      const target = {
        // `page` is the older name the banner form's own live route answers to,
        // accepted here so a caller cannot lose its page over a parameter name.
        pageId: String(query.pageId || query.page || ''),
        pageType: String(query.pageType || ''),
        // The address as it stands in the bar. It may carry a query — a
        // category page IS a query — so it is taken whole, not parsed apart.
        path: String(query.path || query.url || ''),
      }

      const answer = resolvePublicBanners(readDb(), target, { imageExists: fileExists })

      res.set('Cache-Control', 'no-store')
      res.json({
        // The three facts the page was resolved by — and nothing about the
        // server's own bookkeeping (`named` is how it decided whether to fall
        // back to the address).
        page: {
          pageId: answer.page.pageId,
          pageType: answer.page.pageType,
          path: answer.page.path,
        },
        pageKey: answer.pageKey,
        slots: answer.slots,
        banners: answer.banners,
        counts: answer.counts,
        now: new Date().toISOString(),
      })
    } catch (error) {
      console.error('[public-banners] не вдалося визначити банери сторінки', error)
      res.status(500).json({ error: 'Не вдалося прочитати банери для цієї сторінки.' })
    }
  })
}
