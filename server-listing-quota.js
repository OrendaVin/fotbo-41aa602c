// The two allowances of one account: how many listings it may publish, and
// where its bundled VIP/ТОП placements go.
//
// The rule of the marketplace is short: the first two listings are free, the
// third one needs a package. This module is the ONLY place that rule is
// answered, so the sell form, the cabinet counter, the panel and the server can
// never disagree about who may publish what — and the same is true of the VIP
// and ТОП placements a package hands over: they are spent here and nowhere else.
//
// Three things make the free allowance hard to cheat:
//   • the counter only ever grows — deleting a listing does not give the
//     publication back, because `freeUsed` is incremented and never decreased;
//     the `listingQuotaLedger` row written for every publication is the proof,
//     and when the counter row is ever lost it is rebuilt from that ledger;
//   • a publication is taken from the quota in the same synchronous
//     read-modify-write as the listing itself (Node handles one request at a
//     time, and the seller route has no `await` between reading and saving), so
//     two clicks in two tabs cannot both slip under the limit;
//   • a second account on the same device inherits the counter of the first
//     one (`deviceKeys`), so registering again does not hand out two more free
//     listings.
//
// A placement is never switched on by a package: the package hands over rows in
// `promotionAllocations` marked `available`, and only the seller spends one — on
// the listing he chooses, with the dates computed here. An unspent placement
// expires with its package and is never applied to a random listing.
//
// Nothing here talks HTTP: server.js hands the module a db object, it mutates
// that object and says what happened. Saving is the caller's business, which is
// what makes the reservation rollback-able when a listing fails to be stored.

import { randomUUID } from 'crypto'

import {
  FREE_LISTINGS,
  subscriptionBalance,
  subscriptionIsLive,
  plural,
} from './src/lib/tariffs.js'

import {
  DEFAULT_PLACEMENT_DAYS,
  applyPlacement,
  listingTier,
  normalizePlacementKind,
  placementWindow,
} from './src/lib/listingTiers.js'

const QUOTA = 'listingQuota'
const SUBSCRIPTIONS = 'tariffSubscriptions'
// One line per publication taken (`consume`) and per package credit (`credit`).
// A consume row is stamped when the publish fails, and it is what proves that a
// deleted listing never came back into the allowance.
const LEDGER = 'listingQuotaLedger'
// One row per VIP/ТОП placement a paid package handed over.
const ALLOCATIONS = 'promotionAllocations'
// The seller's promotion history — what the cabinet shows.
const PROMOTIONS = 'promotions'

const LEDGER_LIMIT = 5000

const nowIso = () => new Date().toISOString()
const whole = (value) => Math.max(0, Math.round(Number(value) || 0))

const rowsOf = (db, key) => (Array.isArray(db[key]) ? db[key] : [])

/** The stored counter of one account, or a fresh zero row (not yet saved). */
function storedRow(db, userId) {
  return rowsOf(db, QUOTA).find((row) => String(row.userId) === String(userId)) || null
}

/**
 * How many free publications the ledger says this account already took.
 *
 * The counter row is the fast answer, this is the durable one: if a repair, a
 * restore or a hand edit loses `listingQuota`, the allowance is rebuilt from
 * the lines the shop itself wrote instead of quietly starting from zero.
 */
function freeUsedFromLedger(db, userId) {
  return rowsOf(db, LEDGER).filter(
    (row) =>
      String(row.userId) === String(userId) &&
      String(row.kind || 'consume') === 'consume' &&
      String(row.source || '') === 'free' &&
      !row.releasedAt
  ).length
}

function freshRow(db, userId) {
  const limit = FREE_LISTINGS
  return {
    id: `quota-${String(userId)}`,
    userId: String(userId),
    freeLimit: limit,
    freeUsed: Math.min(limit, db ? freeUsedFromLedger(db, userId) : 0),
    deviceKeys: [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  }
}

/** The counter of one account, created inside `db` when it is missing. */
export function quotaRowFor(db, userId) {
  const rows = rowsOf(db, QUOTA)
  const found = rows.find((row) => String(row.userId) === String(userId))
  if (found) {
    // A row seeded by an older version may lack the newer keys.
    if (!Array.isArray(found.deviceKeys)) found.deviceKeys = []
    if (!Number.isFinite(Number(found.freeLimit))) found.freeLimit = FREE_LISTINGS
    // The counter is never allowed to fall behind the ledger: a lost or hand
    // edited row must not hand the same free publications out twice.
    const ledgerUsed = Math.min(whole(found.freeLimit) || FREE_LISTINGS, freeUsedFromLedger(db, userId))
    if (ledgerUsed > whole(found.freeUsed)) found.freeUsed = ledgerUsed
    return found
  }
  const row = freshRow(db, userId)
  db[QUOTA] = [...rows, row]
  return row
}

/** The account row inside THIS db copy (the session's copy is a different one). */
function userRow(db, userId) {
  const users = Array.isArray(db.users) ? db.users : []
  const index = users.findIndex((row) => String(row.id) === String(userId))
  return index === -1 ? null : { users, index, user: users[index] }
}

/**
 * The package currently in force for an account: the one with the most left,
 * preferring the premium one when two are running. `null` when nothing at all
 * is running — an expired package keeps its row but stops counting.
 */
export function activeSubscriptionOf(db, userId) {
  const now = Date.now()
  const live = rowsOf(db, SUBSCRIPTIONS).filter(
    (row) => String(row.userId) === String(userId) && subscriptionIsLive(row, now)
  )
  if (!live.length) return null
  const rank = (row) => {
    const balance = subscriptionBalance(row)
    return [
      row.priority === true ? 1 : 0,
      balance.publications,
      new Date(row.endsAt || 0).getTime() || 0,
    ]
  }
  return live.sort((a, b) => {
    const [ap, ai, at] = rank(a)
    const [bp, bi, bt] = rank(b)
    if (ap !== bp) return bp - ap
    if (ai !== bi) return bi - ai
    return bt - at
  })[0]
}

/**
 * Everything the cabinet and the sell form need to know about one account:
 * the free allowance, what a package adds, and whether publishing is possible
 * without buying anything.
 */
export function publicationState(db, userId) {
  const row = storedRow(db, userId) || freshRow(db, userId)
  const subscription = activeSubscriptionOf(db, userId)
  const balance = subscriptionBalance(subscription)
  const account = userRow(db, userId)
  const extra = whole(account?.user?.extraListings)

  const freeLimit = whole(row.freeLimit) || FREE_LISTINGS
  const freeUsed = Math.min(freeLimit, whole(row.freeUsed))
  const freeRemaining = Math.max(0, freeLimit - freeUsed)
  const paidRemaining = balance.publications + extra

  return {
    freeLimit,
    freeUsed,
    freeRemaining,
    paidRemaining,
    extraListings: extra,
    subscriptionId: subscription?.id || '',
    subscriptionPlan: subscription?.planName || '',
    publicationsTotal: whole(subscription?.publicationsTotal),
    publicationsUsed: whole(subscription?.publicationsUsed),
    vipTotal: whole(subscription?.vipTotal),
    vipUsed: whole(subscription?.vipUsed),
    topTotal: whole(subscription?.topTotal),
    topUsed: whole(subscription?.topUsed),
    priority: subscription?.priority === true,
    endsAt: subscription?.endsAt || '',
    canPublish: freeRemaining + paidRemaining > 0,
    usedTotal: freeUsed + whole(subscription?.publicationsUsed) + extra,
  }
}

/** The two more free listings are over — in words a seller understands. */
const limitMessage = () =>
  `Безкоштовні ${FREE_LISTINGS} ${plural(
    FREE_LISTINGS,
    'публікація',
    'публікації',
    'публікацій'
  )} уже використані. Оберіть тариф, щоб публікувати далі.`

/**
 * The same allowance cannot be re-opened by registering again on the same
 * phone or computer: every counter shares its `deviceKeys` with the accounts
 * that used the same device, and the highest counter wins.
 */
function adoptDeviceUsage(db, row, deviceKeys) {
  if (!Array.isArray(deviceKeys) || !deviceKeys.length) return
  for (const key of deviceKeys) {
    const clean = String(key || '').trim()
    if (!clean || row.deviceKeys.includes(clean)) continue
    row.deviceKeys.push(clean)
    const siblings = rowsOf(db, QUOTA).filter(
      (other) => String(other.userId) !== String(row.userId) && (other.deviceKeys || []).includes(clean)
    )
    const highest = siblings.reduce((max, other) => Math.max(max, whole(other.freeUsed)), 0)
    if (highest > whole(row.freeUsed)) row.freeUsed = Math.min(whole(row.freeLimit) || FREE_LISTINGS, highest)
  }
}

/**
 * Take ONE publication from the account, before the listing is stored.
 *
 * Returns `{ ok: true, source, reservationId, state }` where source says what
 * paid for it — `free`, `subscription` or `extra` (a single publication bought
 * earlier) — or `{ ok: false, code: 'quota_exceeded', ... }` with the words to
 * show. The `reservationId` is the handle `recordPublication` uses to bind the
 * ledger line to the listing that was published and `releasePublication` uses
 * to give it back if storing the listing failed.
 */
export function reservePublication(db, user, { deviceKeys = [] } = {}) {
  const userId = String(user?.id || '')
  if (!userId) return { ok: false, code: 'no_user', error: 'Потрібно увійти в акаунт' }

  // The owner's own listings are not limited by the seller allowance: he is
  // the shop, and his rows arrive from the panel, not from the sell form.
  const role = String(user.role || '')
  const account = userRow(db, userId)
  if (role === 'admin' || String(account?.user?.role || '') === 'admin') {
    return { ok: true, source: 'owner', state: publicationState(db, userId) }
  }

  const row = quotaRowFor(db, userId)
  adoptDeviceUsage(db, row, deviceKeys)

  const state = publicationState(db, userId)
  const reservationId = randomUUID()

  if (state.freeRemaining > 0) {
    // Never past the limit, whatever a hand-edited counter says: the free two
    // are a promise the shop makes once per account, not a number to outgrow.
    row.freeUsed = Math.min(whole(row.freeLimit) || FREE_LISTINGS, whole(row.freeUsed) + 1)
    row.updatedAt = nowIso()
    return {
      ok: true,
      source: 'free',
      reservationId,
      freeUsedBefore: whole(state.freeUsed),
      freeUsedAfter: whole(row.freeUsed),
      state: publicationState(db, userId),
    }
  }

  const subscription = activeSubscriptionOf(db, userId)
  const balance = subscriptionBalance(subscription)
  if (subscription && balance.publications > 0) {
    subscription.publicationsUsed = whole(subscription.publicationsUsed) + 1
    subscription.updatedAt = nowIso()
    return {
      ok: true,
      source: 'subscription',
      reservationId,
      subscriptionId: subscription.id,
      freeUsedBefore: whole(state.freeUsed),
      freeUsedAfter: whole(state.freeUsed),
      state: publicationState(db, userId),
    }
  }

  const fresh = userRow(db, userId)
  if (fresh && whole(fresh.user.extraListings) > 0) {
    fresh.users[fresh.index] = {
      ...fresh.user,
      extraListings: whole(fresh.user.extraListings) - 1,
      updatedAt: nowIso(),
    }
    db.users = fresh.users
    return {
      ok: true,
      source: 'extra',
      reservationId,
      freeUsedBefore: whole(state.freeUsed),
      freeUsedAfter: whole(state.freeUsed),
      state: publicationState(db, userId),
    }
  }

  return {
    ok: false,
    code: 'quota_exceeded',
    error: limitMessage(),
    state,
    needsPlan: true,
  }
}

/**
 * Write the ledger line that explains where one publication came from.
 *
 * Called once the listing exists, inside the same db object the listing is
 * saved in, so the counter and its proof can never drift apart. It is a pure
 * `consume` line: `freeUsedBefore` / `freeUsedAfter` show the free allowance
 * moving, and a package publication keeps its entitlement id. Deleting the
 * listing later stamps `removedAt` — it never writes `releasedAt`, because a
 * published listing never comes back into the allowance.
 */
export function recordPublication(
  db,
  user,
  reservation,
  { productId = '', collection = '', listingName = '', at } = {}
) {
  if (!reservation || reservation.ok !== true) return null
  const userId = String(user?.id || reservation.userId || '')
  if (!userId) return null
  // The owner publishes from the panel: his rows are not part of the allowance
  // and must not appear in the sellers' ledger.
  if (reservation.source === 'owner') return null

  const rows = rowsOf(db, LEDGER)
  const id = String(reservation.reservationId || '')
  const existing = id ? rows.find((row) => String(row.id) === id) : null
  if (existing) {
    existing.productId = String(productId || existing.productId || '')
    existing.collection = String(collection || existing.collection || '')
    existing.listingName = String(listingName || existing.listingName || '')
    return existing
  }

  const row = {
    id: id || randomUUID(),
    userId,
    kind: 'consume',
    source: String(reservation.source || ''),
    orderId: '',
    entitlementId: String(reservation.subscriptionId || ''),
    productId: String(productId || ''),
    listingName: String(listingName || ''),
    collection: String(collection || ''),
    publications: 1,
    freeUsedBefore: whole(reservation.freeUsedBefore),
    freeUsedAfter: whole(reservation.freeUsedAfter),
    createdAt: at || nowIso(),
    releasedAt: null,
    releasedReason: '',
    demo: false,
  }
  db[LEDGER] = [row, ...rows].slice(0, LEDGER_LIMIT)
  return row
}

/** The line of a reservation that was ALREADY given back, if there is one. */
function releasedLineOf(db, reservationId) {
  if (!reservationId) return null
  const row = rowsOf(db, LEDGER).find((item) => String(item.id) === String(reservationId))
  return row && row.releasedAt ? row : null
}

/**
 * One ledger line, marked as given back — only a failed save ever does this.
 *
 * When the save failed before the listing was recorded there is no line yet, so
 * one is written here, already stamped as released. That marker is what makes a
 * release repeatable-safe: the second attempt sees it and hands nothing back a
 * second time. It carries `publications: 0`, so it never counts towards the
 * free allowance (see `freeUsedFromLedger`, which skips released lines).
 */
function markLedgerReleased(
  db,
  reservationId,
  reason,
  { userId = '', kind = '', subscriptionId = '' } = {}
) {
  if (!reservationId) return null
  const rows = rowsOf(db, LEDGER)
  const index = rows.findIndex((item) => String(item.id) === String(reservationId))
  const stamp = nowIso()
  const why = String(reason || 'publish_failed')

  if (index !== -1) {
    const row = rows[index]
    row.releasedAt = stamp
    row.releasedReason = why
    row.publications = 0
    return row
  }

  const marker = {
    id: String(reservationId),
    userId: String(userId),
    kind: 'consume',
    source: String(kind || ''),
    orderId: '',
    entitlementId: String(subscriptionId || ''),
    productId: '',
    listingName: '',
    collection: '',
    publications: 0,
    freeUsedBefore: 0,
    freeUsedAfter: 0,
    createdAt: stamp,
    releasedAt: stamp,
    releasedReason: why,
    demo: false,
  }
  db[LEDGER] = [marker, ...rows].slice(0, LEDGER_LIMIT)
  return marker
}

/**
 * Give a publication back when the listing could not be stored after all.
 * Only the reservation THIS request made is released — a published listing is
 * never returned to the allowance, and a deleted one never comes back with it.
 *
 * Accepts either the whole reservation (`releasePublication(db, user, res)`) or
 * the pair the older call sites pass (`db, user, source, subscriptionId`).
 */
export function releasePublication(db, user, source, subscriptionId = '') {
  const userId = String(user?.id || '')
  if (!userId || !source) return null

  const reservation = typeof source === 'object' ? source : null
  const kind = reservation ? reservation.source : source
  const subscriptionIdValue = reservation ? reservation.subscriptionId : subscriptionId
  if (!kind || kind === 'owner') return null

  // This very attempt was already given back — a retried catch block, a request
  // sent twice, a caller that releases and then saves again. Nothing is handed
  // over twice: otherwise two failed saves in a row would refill the free
  // allowance, which is exactly the limit the marketplace promises.
  const reservationId = String(reservation?.reservationId || '')
  if (reservationId && releasedLineOf(db, reservationId)) return null

  let released = null

  if (kind === 'free') {
    const row = storedRow(db, userId)
    if (row && whole(row.freeUsed) > 0) {
      row.freeUsed = whole(row.freeUsed) - 1
      row.updatedAt = nowIso()
    }
    released = row
  } else if (kind === 'subscription') {
    const subscription = subscriptionIdValue
      ? rowsOf(db, SUBSCRIPTIONS).find((row) => String(row.id) === String(subscriptionIdValue))
      : activeSubscriptionOf(db, userId)
    if (subscription && whole(subscription.publicationsUsed) > 0) {
      subscription.publicationsUsed = whole(subscription.publicationsUsed) - 1
      subscription.updatedAt = nowIso()
    }
    released = subscription
  } else if (kind === 'extra') {
    const account = userRow(db, userId)
    if (!account) return null
    account.users[account.index] = {
      ...account.user,
      extraListings: whole(account.user.extraListings) + 1,
      updatedAt: nowIso(),
    }
    db.users = account.users
    released = account.users[account.index]
  } else {
    return null
  }

  // The ledger line the failed attempt would have produced is stamped, not
  // deleted: the audit trail keeps the attempt, the allowance is whole again.
  // A reservation without a line yet gets one, so it can never be released
  // twice (see releasedLineOf above).
  if (reservationId) {
    markLedgerReleased(db, reservationId, 'publish_failed', {
      userId,
      kind,
      subscriptionId: subscriptionIdValue,
    })
  }

  return released
}

/**
 * Note that a listing was removed by its seller.
 *
 * Nothing is given back — that is the whole point of the rule — but the ledger
 * line stays and says so, so «куди поділась публікація» is answered by the
 * database months later.
 */
export function noteListingRemoved(db, productId, reason = 'listing_removed') {
  const id = String(productId || '')
  if (!id) return 0
  let touched = 0
  for (const row of rowsOf(db, LEDGER)) {
    if (String(row.kind || 'consume') !== 'consume') continue
    if (String(row.productId || '') !== id) continue
    if (row.removedAt) continue
    row.removedAt = nowIso()
    row.removedReason = String(reason || 'listing_removed')
    touched += 1
  }
  return touched
}

/**
 * Put the counter right for accounts that published before this engine
 * existed: as many listings as the shop already shows are treated as used.
 * Called by the seed script only — the live routes never rewrite history.
 */
export function syncQuotaWithExistingListings(db, { publishedPerUser = {} } = {}) {
  const touched = []
  for (const [userId, published] of Object.entries(publishedPerUser)) {
    const row = quotaRowFor(db, userId)
    const used = Math.min(whole(row.freeLimit) || FREE_LISTINGS, whole(published))
    if (used > whole(row.freeUsed)) {
      row.freeUsed = used
      row.updatedAt = nowIso()
      touched.push(row)
    }
  }
  return touched
}

// ===========================================================================
// VIP and ТОП placements
// ===========================================================================

/**
 * The placements of one account that nobody has spent yet.
 *
 * A package credits a row per placement, so «1 VIP» is one thing the seller can
 * give to one listing — not a counter that a route may apply to whatever comes
 * first. Rows of a package that is no longer running are left out: they expire
 * with it (see sweepSubscriptions in server-tariff-routes.js).
 */
export function availablePlacements(db, userId, kind = '') {
  const subscription = activeSubscriptionOf(db, userId)
  const wanted = kind ? normalizePlacementKind(kind) : ''
  return rowsOf(db, ALLOCATIONS).filter(
    (row) =>
      String(row.userId) === String(userId) &&
      row.status === 'available' &&
      (!subscription || String(row.entitlementId) === String(subscription.id)) &&
      (!wanted || String(row.kind) === wanted)
  )
}

/**
 * What the cabinet's «Мої просування» screen prints: how many VIP and ТОП are
 * left, which package they belong to, and the rows behind the numbers.
 *
 * The counters of the package are what the server spends, so they are the
 * numbers shown; the rows say which ones are still unspent. A package activated
 * before placements were tracked as rows has no rows, and the counters still
 * rule — one code path for both.
 */
export function placementState(db, userId) {
  const subscription = activeSubscriptionOf(db, userId)
  const balance = subscriptionBalance(subscription)
  const rows = availablePlacements(db, userId)
  return {
    hasPlan: Boolean(subscription),
    planName: subscription?.planName || '',
    endsAt: subscription?.endsAt || '',
    placementDays: whole(subscription?.placementDays) || DEFAULT_PLACEMENT_DAYS,
    vip: balance.vip,
    top: balance.top,
    vipRows: rows.filter((row) => String(row.kind) === 'vip').length,
    topRows: rows.filter((row) => String(row.kind) === 'top').length,
    rows,
  }
}

/**
 * Spend one bundled placement on the listing the seller chose.
 *
 * Everything is checked against the same db copy and written without an `await`
 * in between, so the last placement cannot be handed to two listings by two
 * clicks: the second call sees a counter of zero and is refused. Returns
 * `{ ok: true, listing, promotion, allocation, available }`, or
 * `{ ok: false, status, code, error }` with the words to show.
 *
 * The caller keeps the HTTP side: it finds the listing, checks that it belongs
 * to the seller and that it is published, then saves the database. Nothing here
 * touches a listing the seller did not pick — an unspent placement is never
 * applied on its own.
 */
export function consumePlacement(
  db,
  user,
  { kind, product, collectionRows, index, collection = '' } = {}
) {
  const userId = String(user?.id || '')
  if (!userId) {
    return { ok: false, status: 401, code: 'no_user', error: 'Потрібно увійти в акаунт' }
  }

  const placementKind = normalizePlacementKind(kind)
  if (!product || !Array.isArray(collectionRows) || !Number.isInteger(index) || index < 0) {
    return { ok: false, status: 400, code: 'no_listing', error: 'Оберіть об’явлення для просування' }
  }

  const subscription = activeSubscriptionOf(db, userId)
  if (!subscription) {
    return {
      ok: false,
      status: 403,
      code: 'no_plan',
      error: 'VIP і ТОП доступні за активним тарифом — оберіть пакет',
    }
  }

  const balance = subscriptionBalance(subscription)
  const left = placementKind === 'vip' ? balance.vip : balance.top
  if (left <= 0) {
    return {
      ok: false,
      status: 400,
      code: 'no_placement',
      error:
        placementKind === 'vip'
          ? 'Вільних VIP-розміщень за тарифом не залишилось'
          : 'Вільних ТОП-розміщень за тарифом не залишилось',
      available: balance,
    }
  }

  const days = Math.max(1, whole(subscription.placementDays) || DEFAULT_PLACEMENT_DAYS)
  const now = Date.now()
  const nowString = new Date(now).toISOString()

  // A cheaper placement must never push a VIP announcement down a row. Spending
  // ТОП on something already sitting in the VIP row would move it lower and burn
  // the credit for nothing, so it is refused before anything is written — the
  // seller keeps the placement and picks another listing.
  if (placementKind === 'top' && listingTier(product) === 'vip') {
    return {
      ok: false,
      status: 400,
      code: 'stronger_placement',
      error: 'Це об’явлення вже у VIP-ряді — ТОП його не підніме. Оберіть інше об’явлення.',
      available: balance,
    }
  }

  const window = placementWindow(product, days, now)

  // The placement row that is being spent is bound to THIS listing, so the panel
  // can always say which announcement took which credit.
  const allocations = rowsOf(db, ALLOCATIONS)
  const allocationIndex = allocations.findIndex(
    (row) =>
      String(row.userId) === userId &&
      String(row.entitlementId) === String(subscription.id) &&
      String(row.kind) === placementKind &&
      row.status === 'available'
  )
  const allocation = allocationIndex === -1 ? null : allocations[allocationIndex]
  if (allocation) {
    allocations[allocationIndex] = {
      ...allocation,
      status: 'spent',
      listingId: product.id,
      listingName: product.name || '',
      collection: String(collection || ''),
      startsAt: window.startsAt,
      expiresAt: window.expiresAt,
      spentAt: nowString,
      updatedAt: nowString,
    }
    db[ALLOCATIONS] = allocations
  }

  const nextListing = applyPlacement(product, {
    kind: placementKind,
    days,
    now,
    source: 'subscription',
    subscriptionId: subscription.id,
    allocationId: allocation?.id || '',
  })
  // The seller's own row is replaced in place — the caller saves the collection.
  collectionRows[index] = nextListing

  if (placementKind === 'vip') subscription.vipUsed = whole(subscription.vipUsed) + 1
  else subscription.topUsed = whole(subscription.topUsed) + 1
  subscription.updatedAt = nowString
  db[SUBSCRIPTIONS] = rowsOf(db, SUBSCRIPTIONS)

  const promotion = {
    id: randomUUID(),
    listingId: product.id,
    listingName: product.name || '',
    collection: String(collection || ''),
    userId,
    sellerId: product.sellerId || '',
    tier: placementKind,
    placement: placementKind,
    days,
    price: 0,
    paidFrom: 'subscription',
    paymentMethod: 'subscription',
    paymentStatus: 'paid',
    source: 'subscription',
    subscriptionId: subscription.id,
    allocationId: allocation?.id || '',
    status: 'active',
    startAt: window.startsAt,
    endAt: window.expiresAt,
    createdAt: nowString,
  }
  db[PROMOTIONS] = [promotion, ...rowsOf(db, PROMOTIONS)].slice(0, 3000)

  return {
    ok: true,
    listing: nextListing,
    promotion,
    allocation: allocation ? { ...allocation, status: 'spent' } : null,
    available: subscriptionBalance(subscription),
    window,
  }
}
