// Restores the site's own name — «BoxAmazon» — in every place db.json holds it.
// The rename to «Market» touched the site texts, the page copy, the payment
// requisites, the top-up card holder and the company of every vacancy; this
// script puts the owner's name back and leaves third-party names (a seller
// called «Gadget Market») untouched. Idempotent: running it twice changes
// nothing the second time.
import { readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '..', 'db.json')

const BRAND = 'BoxAmazon'
const INITIALS = 'BA'
const FROM = 'Market'

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const changed = []

// ── 1. Site texts: brand name, logo letters and every sentence that names the
// site. Each entry is matched by its key so an unrelated string is never hit.
const TEXT_KEYS = {
  'brand.name': BRAND,
  'brand.initials': INITIALS,
  'catalog.badge': `📦 ${BRAND}`,
  'articles.badge': `📝 Блог ${BRAND}`,
  'account.event.registeredText': `Ви зареєструвалися на сайті ${BRAND}`,
  'footer.sellerJoin': `Продавати на ${BRAND}`,
}
for (const row of db.siteTexts || []) {
  const next = TEXT_KEYS[row.key]
  if (next === undefined) continue
  if (row.value !== next) {
    changed.push(`siteTexts ${row.key}: «${row.value}» → «${next}»`)
    row.value = next
  }
}

// ── 2. Static pages: the «Про нас» lead sentence names the shop.
for (const page of db.pages || []) {
  if (typeof page.subtitle === 'string' && page.subtitle.includes(FROM)) {
    const next = page.subtitle.split(FROM).join(BRAND)
    changed.push(`pages ${page.slug}: subtitle`)
    page.subtitle = next
  }
}

// ── 3. Cards that receive the money: the checkout copy and the top-up card.
for (const row of db.checkoutSettings || []) {
  if (row.paymentCardHolder === FROM) {
    row.paymentCardHolder = BRAND
    changed.push('checkoutSettings: paymentCardHolder')
  }
}
for (const row of db.topupSettings || []) {
  if (row.cardHolder === FROM) {
    row.cardHolder = BRAND
    changed.push('topupSettings: cardHolder')
  }
}

// ── 4. Vacancies are published by the shop itself, so the company is its name.
for (const row of db.jobs || []) {
  if (row.company === FROM) {
    row.company = BRAND
    changed.push(`jobs ${row.slug}: company`)
  }
}

writeFileSync(DB_PATH, JSON.stringify(db, null, 2) + '\n')

if (changed.length === 0) {
  console.log('Nothing to change — the brand is already', BRAND)
} else {
  console.log(`Restored «${BRAND}» in ${changed.length} place(s):`)
  for (const line of changed) console.log(' •', line)
}

// A remaining «Market» is reported so nothing is left half-renamed — a seller
// shop named «Gadget Market» is the one expected hit.
const rest = []
const walk = (node, path = '') => {
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`))
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k)
    return
  }
  if (typeof node === 'string' && /\bMarket\b/.test(node)) rest.push(`${path}: ${node}`)
}
walk(db)
if (rest.length) {
  console.log('\nStill says «Market» (check by hand):')
  for (const line of rest) console.log(' –', line)
}
