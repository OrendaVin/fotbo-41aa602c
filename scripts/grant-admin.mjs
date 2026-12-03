// Promotes an existing account to full administrator.
//
// The account is edited in place — no duplicate is created, the password and the
// shop stay untouched. The role is what the server checks on every admin sign-in,
// so this single field is what grants (or later revokes) panel access.
//
//   node scripts/grant-admin.mjs verhoglyaq@gmail.com
import { readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dbPath = join(root, 'db.json')
const email = String(process.argv[2] || '').trim().toLowerCase()

if (!email) {
  console.error('Вкажіть пошту акаунта: node scripts/grant-admin.mjs user@example.com')
  process.exit(1)
}

const db = JSON.parse(readFileSync(dbPath, 'utf8'))
const users = db.users || []
const index = users.findIndex((u) => String(u.email || '').trim().toLowerCase() === email)

if (index === -1) {
  console.error(`Акаунт ${email} не знайдено — спершу він має зареєструватися на сайті.`)
  process.exit(1)
}

const before = users[index]
users[index] = {
  ...before,
  role: 'admin',
  blocked: false,
  failedLoginAttempts: 0,
  lockedUntil: null,
  updatedAt: new Date().toISOString(),
}
db.users = users
writeFileSync(dbPath, JSON.stringify(db, null, 2) + '\n')

console.log(`Готово: ${before.email} (${before.name || 'без імені'}) тепер адміністратор.`)
console.log(`Роль: ${before.role || 'user'} → admin`)
