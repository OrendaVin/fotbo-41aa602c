// One-off check: every default footer address resolves to a real route.
import { readFileSync } from 'fs'

const src = readFileSync('src/data/footerLinks.js', 'utf8')
const db = JSON.parse(readFileSync('db.json', 'utf8'))
const slugs = new Set((db.pages || []).map((p) => p.slug))
const hrefs = [...src.matchAll(/href: '([^']+)'/g)].map((m) => m[1])
const router = readFileSync('src/app/router.jsx', 'utf8')
const bad = []

for (const href of hrefs) {
  if (href === '@postListing') continue
  const path = href.split('#')[0]
  if (path.startsWith('/info/')) {
    if (!slugs.has(path.slice(6))) bad.push(`${href} (немає сторінки)`)
    continue
  }
  const ok = router.includes(`path="${path}"`) || router.includes(`path="${path}/`)
  if (!ok) bad.push(href)
}

console.log('hrefs:', hrefs.join(', '))
console.log(bad.length ? `BROKEN: ${bad.join(', ')}` : 'усі адреси підвалу відкриваються')
