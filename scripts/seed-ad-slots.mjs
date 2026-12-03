// Seed: the advertising places — kept as an alias of the canonical seeder.
//
//   node scripts/seed-ad-slots.mjs
//
// This file used to carry its own list of four places. That list now lives in the
// canonical registry (src/lib/adSlotRegistry.js), and the script that writes it
// into db.json is `scripts/seed-ad-slots-pages.mjs`. Running this one is exactly
// the same thing, so an old command in a note or a habit still works — and the
// project never has two seeds that can disagree.
//
// SAFE TO RE-RUN: stored rows win (the owner may have renamed a place, closed it
// or switched it off on phones); the registry only fills what is missing.

import './seed-ad-slots-pages.mjs'
