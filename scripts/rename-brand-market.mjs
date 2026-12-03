// Sets the site's own name to «Market» in every place db.json holds it — the
// texts the logo reads, the page copy, the payment requisites and the company
// of the shop's own vacancies. The contact details (the info@boxamazon.ua
// mailbox, the @Box_Pallet Telegram handle) are NOT the brand name and are left
// exactly as the owner gave them.
//
// Idempotent: running it twice changes nothing the second time.
import { readFileSync, writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const DB_PATH = join(__dirname, '..', 'db.json')

const FROM = 'BoxAmazon'
const TO = 'Market'
const INITIALS = 'M'

const db = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const changed = []

// ── 1. Site texts. Every value that names the shop is rewritten, except the
// mailbox — an e-mail address is a contact, not a wordmark.
const TEXT_KEYS_FIXED = { 'brand.name': TO, 'brand.initials': INITIALS }
for (const row of db.siteTexts || []) {
  if (!row || typeof row.key !== 'string') continue
  const fixed = TEXT_KEYS_FIXED[row.key]
  if (fixed !== undefined) {
    if (row.value !== fixed) {
      changed.push(`siteTexts ${row.key}: «${row.value}» → «${fixed}»`)
      row.value = fixed
    }
    continue
  }
  if (row.key === 'footer.email') continue
  if (typeof row.value === 'string' && row.value.includes(FROM)) {
    changed.push(`siteTexts ${row.key}`)
    row.value = row.value.split(FROM).join(TO)
  }
}

// ── 2. Static pages: the «Про нас» lead sentence names the shop.
for (const page of db.pages || []) {
  if (typeof page.subtitle === 'string' && page.subtitle.includes(FROM)) {
    changed.push(`pages ${page.slug}: subtitle`)
    page.subtitle = page.subtitle.split(FROM).join(TO)
  }
}

// ── 3. Cards that receive the money: the checkout copy and the top-up card.
for (const row of db.checkoutSettings || []) {
  if (row.paymentCardHolder === FROM) {
    row.paymentCardHolder = TO
    changed.push('checkoutSettings: paymentCardHolder')
  }
}
for (const row of db.topupSettings || []) {
  if (row.cardHolder === FROM) {
    row.cardHolder = TO
    changed.push('topupSettings: cardHolder')
  }
}

// ── 4. The shop publishes its own vacancies, so the company is its name.
for (const row of db.jobs || []) {
  if (row.company === FROM) {
    row.company = TO
    changed.push(`jobs ${row.slug}: company`)
  }
}

writeFileSync(DB_PATH, JSON.stringify(db, null, 2) + '\n')

if (changed.length === 0) {
  console.log(`Nothing to change — the brand is already «${TO}»`)
} else {
  console.log(`Set «${TO}» in ${changed.length} place(s):`)
  for (const line of changed) console.log(' •', line)
}

// Whatever still says the old name is reported so nothing stays half-renamed.
const rest = []
const walk = (node, path = '') => {
  if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`))
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k)
    return
  }
  if (typeof node === 'string' && node.includes(FROM)) rest.push(`${path}: ${node}`)
}
walk(db)
if (rest.length) {
  console.log(`\nStill says «${FROM}» (check by hand):`)
  for (const line of rest) console.log(' –', line)
}
