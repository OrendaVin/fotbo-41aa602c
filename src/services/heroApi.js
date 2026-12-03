// The home page banner — the data layer for db.json `homeHero`.
//
// One row holds the first screen of the site: the headline, the subtitle, the
// two buttons and the photo. It is PUBLIC to read (a visitor never signs in to
// see the front page) and admin-only to write, because the collection is not in
// `privateCollections` of admin.config.json — the generic API in server.js
// already enforces exactly that.
//
// Reading never throws: a missing row or a closed network is the normal state
// of a fresh build, and the renderer falls back to src/features/home/heroDefaults.js.
import { create, list, patch } from './api.js'
import { HERO_COLLECTION } from '../lib/heroBanner.js'

/** Every banner row — the admin panel picks the home-page one from the list. */
export async function listHomeHero() {
  try {
    const rows = await list(HERO_COLLECTION)
    return Array.isArray(rows) ? rows : []
  } catch {
    return []
  }
}

/** Save the edits of the panel into the existing row. */
export const saveHomeHero = (id, changes) => patch(HERO_COLLECTION, id, changes)

/** The row does not exist yet (a fresh database) — create it once. */
export const createHomeHero = (record) => create(HERO_COLLECTION, record)
