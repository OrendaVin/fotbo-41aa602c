// One-off seed: gives the existing accounts and shops a realistic presence
// history, so the owner's panel shows a mix of «На сайті» and «Був(ла) …»
// instead of an empty column. Safe to run once; it never touches anything but
// lastSeenAt / lastSeenPath.
import { readFileSync, writeFileSync, renameSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const DB_PATH = join(root, 'db.json')
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const now = Date.now()
const minutesAgo = (m) => new Date(now - m * 60 * 1000).toISOString()

// A spread of states: one person browsing right now, one a few minutes ago,
// one yesterday, one a week ago.
const PLAN = [
  { minutes: 0, path: '/catalog' },
  { minutes: 4, path: '/seller/dashboard' },
  { minutes: 95, path: '/box/amazon-paleta-2' },
  { minutes: 60 * 26, path: '/' },
  { minutes: 60 * 24 * 6, path: '/articles' },
]

db.users = (db.users || []).map((user, index) => {
  const plan = PLAN[index % PLAN.length]
  return { ...user, lastSeenAt: minutesAgo(plan.minutes), lastSeenPath: plan.path }
})

const seenByUser = new Map(db.users.map((u) => [String(u.id), u]))

db.sellers = (db.sellers || []).map((seller, index) => {
  const owner = seenByUser.get(String(seller.userId))
  const plan = PLAN[index % PLAN.length]
  return {
    ...seller,
    lastSeenAt: owner?.lastSeenAt || minutesAgo(plan.minutes),
    lastSeenPath: owner?.lastSeenPath || plan.path,
  }
})

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)
console.log('presence seeded:', db.users.length, 'users,', db.sellers.length, 'sellers')
