// One-off seed: creates the single `authSettings` record that holds the owner's
// two access switches (sign-in form, registration form). Both start OPEN, so the
// site behaves exactly as before until the owner closes a door in the panel.
// Safe to run more than once — an existing record is left untouched.
import { readFileSync, writeFileSync, renameSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const DB_PATH = join(root, 'db.json')
const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))

const existing = (db.authSettings || []).find((row) => String(row.id) === 'auth')
if (existing) {
  console.log('authSettings already present:', JSON.stringify(existing))
  process.exit(0)
}

db.authSettings = [
  {
    id: 'auth',
    loginEnabled: true,
    registrationEnabled: true,
    updatedAt: new Date().toISOString(),
    updatedBy: 'seed',
  },
]

const tmp = `${DB_PATH}.tmp`
writeFileSync(tmp, JSON.stringify(db, null, 2))
renameSync(tmp, DB_PATH)
console.log('authSettings seeded')
