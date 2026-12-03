import * as L from '../src/lib/bannerLifecycle.js'

const iso = (v) => new Date(v).toISOString()
const dayStart = (d) => L.kyivMomentMs(d)
const dayEnd = (d) => L.kyivMomentMs(d, { end: true })
const span = (d) => (dayEnd(d) - dayStart(d) + 1) / 3600000

for (const d of ['2026-03-28', '2026-03-29', '2026-03-30', '2026-10-24', '2026-10-25', '2026-10-26', '2026-12-01']) {
  console.log(d, 'start', iso(dayStart(d)), 'end', iso(dayEnd(d)), 'hours', span(d))
}

console.log('--- nonexistent spring-forward time')
for (const t of ['2026-03-29T02:30', '2026-03-29T03:00', '2026-03-29T03:30', '2026-03-29T04:00']) {
  const ms = L.kyivMomentMs(t)
  console.log(t, '->', iso(ms), 'label-back:', L.lifecycleMomentLabel(iso(ms)))
}

console.log('--- ambiguous fall-back time')
for (const t of ['2026-10-25T02:30', '2026-10-25T03:30']) {
  const ms = L.kyivMomentMs(t)
  console.log(t, '->', iso(ms), 'label-back:', L.lifecycleMomentLabel(iso(ms)))
}
