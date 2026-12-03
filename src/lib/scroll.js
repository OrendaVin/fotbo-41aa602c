// Scrolling helpers that never throw.
//
// `window.scrollTo` and `Element.scrollIntoView` are called from React effects
// (the layout scrolls to the top on every navigation). In a browser they always
// exist — but in a lightweight DOM (a headless preview, an embedded webview, an
// older engine) they can be missing or unimplemented, and a throw inside an
// effect unmounts the whole React tree: the page goes blank with no visible
// reason. These wrappers make the call a no-op instead, so scrolling can never
// take the site down.

/** Scroll the page to the top. `behavior` is 'auto' (instant) or 'smooth'. */
export function scrollToTop(behavior = 'auto') {
  if (typeof window === 'undefined' || typeof window.scrollTo !== 'function') return
  try {
    window.scrollTo({ top: 0, left: 0, behavior })
  } catch {
    try {
      window.scrollTo(0, 0)
    } catch {
      /* scrolling is a nicety — never a reason to break the page */
    }
  }
}

/** Bring an element into view, if the element and the method both exist. */
export function scrollIntoViewSafe(element, options) {
  if (!element || typeof element.scrollIntoView !== 'function') return
  try {
    element.scrollIntoView(options)
  } catch {
    /* ignore — the element simply stays where it is */
  }
}
