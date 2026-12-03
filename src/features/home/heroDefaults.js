import { LISTING_COMPOSER_PATH } from '../../lib/listingEntry.js'

// ── The first screen's own words ────────────────────────────────────────────
// The banner above the categories is a RECORD, not code: one row in the
// `homeHero` collection of db.json, edited in the owner's panel
// («Банер головної» → /admin/home-hero). This file is the fallback that keeps
// the home page correct before the row arrives, and the shape every other file
// reads — the panel's form, the renderer and the normalizer all agree on these
// keys.
//
// `title` + `titleAccent` are ONE headline set in two lines: the first in
// white, the second in champagne gold. They are stored apart because the
// second line only ever works as a line of its own — an owner who edits the
// headline can rewrite either half without breaking the type.
export const HOME_HERO_ID = 'main'

const HERO_DEFAULTS = {
  id: HOME_HERO_ID,
  // Which banner this row is. The renderer only takes the ones marked for the
  // home page, so the collection can hold other banners later.
  placement: 'home-hero',
  order: 1,
  // Off means the banner shrinks to a single ruled line — the home page never
  // loses its heading, it just stops advertising.
  active: true,
  eyebrow: 'Маркетплейс нового покоління',
  title: 'Знайди більше. Продай швидше.',
  titleAccent: 'Купуй вигідніше!',
  subtitle: 'MARKET — платформа для покупок, продажу, обміну та нових можливостей',
  primaryCtaLabel: 'Дивитися оголошення',
  primaryCtaHref: '/catalog',
  secondaryCtaLabel: 'Подати оголошення',
  // The default sender: the listing composer, which the renderer resolves for
  // the visitor's state (sign in → shop → composer). A custom address typed in
  // the panel is used as-is.
  secondaryCtaHref: LISTING_COMPOSER_PATH,
  // Empty = the banner draws its own graphite-and-gold composition in CSS,
  // which stays crisp at every width. A photo can be uploaded in the panel.
  imageUrl: '',
}

export default HERO_DEFAULTS
