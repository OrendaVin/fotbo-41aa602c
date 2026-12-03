// One-off check: the seeded footer rows must not change the rendered footer.
import { readFileSync } from 'fs'
import { resolveFooterColumns } from '../src/data/footerLinks.js'

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const t = (key, fallback) => fallback

const plain = resolveFooterColumns({ t, postHref: '/login' })
const seeded = resolveFooterColumns({ t, postHref: '/login', overrides: db.footerLinks || [] })

const flat = (columns) => columns.flatMap((c) => c.links.map((l) => `${l.label} → ${l.href}`))
const a = flat(plain)
const b = flat(seeded)

console.log('rows in db:', (db.footerLinks || []).length)
console.log('identical with seeded rows:', JSON.stringify(a) === JSON.stringify(b))

const noAccounts = resolveFooterColumns({
  t,
  postHref: '/login',
  overrides: db.footerLinks || [],
  available: { accounts: false, seller: false },
})
console.log('with accounts/seller off:', flat(noAccounts).length, 'links (было', a.length + ')')
