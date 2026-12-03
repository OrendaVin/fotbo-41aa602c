import { readFileSync } from 'node:fs'
const d = JSON.parse(readFileSync('db.json','utf8'))
const { buildAdSlotRegistry } = await import('../src/lib/adSlotRegistry.js')
const r = buildAdSlotRegistry({ rows: d.adSlots })
for (const s of r.slots) console.log(s.key.padEnd(20), (s.pageTypes||[]).join(','), '|', s.width+'x'+s.height)
