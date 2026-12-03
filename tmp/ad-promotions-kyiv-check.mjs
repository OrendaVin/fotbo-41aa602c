import {
  kyivLocalToIso,
  formatKyivStamp,
  isoToKyivLocal,
  formatKyivDateTime,
  resolveAdPrice,
  validateAdPromotionInput,
  liveAdStatus,
} from '../src/lib/adPromotions.js'

const cases = [
  ['2026-11-26T09:00', '2026-11-26T07:00:00.000Z'], // winter, UTC+2
  ['2026-07-15T12:30', '2026-07-15T09:30:00.000Z'], // summer, UTC+3
  ['2026-03-29T01:30', '2026-03-28T23:30:00.000Z'], // just before DST starts
  ['2026-03-29T04:00', '2026-03-29T01:00:00.000Z'], // during/after DST start
  ['2026-10-25T05:00', '2026-10-25T03:00:00.000Z'], // after DST ends
]
let failed = 0
for (const [local, want] of cases) {
  const got = kyivLocalToIso(local)
  if (got !== want) failed += 1
  console.log(`${got === want ? 'PASS' : 'FAIL'}  ${local} → ${got} (${formatKyivStamp(got)})`)
}
console.log('round-trip:', isoToKyivLocal('2026-11-26T07:00:00.000Z'), formatKyivDateTime('2026-11-26T07:00:00.000Z'))

const promo = {
  id: 'p1',
  serviceKey: 'vip',
  title: 'Тест',
  discountType: 'percent',
  discountValue: 20,
  planIds: ['vip-7'],
  days: [7],
  startsAt: '2026-11-25T00:00:00.000Z',
  endsAt: '2026-11-30T00:00:00.000Z',
  status: 'active',
  endedEarly: false,
  endedAt: '',
  timezone: 'Europe/Kyiv',
}
const q = (now, days = 7) => resolveAdPrice({ basePrice: days === 7 ? 149 : 249, serviceKey: 'vip', days, promotions: [promo], now })
console.log('inside window:', q(Date.parse('2026-11-26T10:00:00Z')).finalPrice, '/ −', q(Date.parse('2026-11-26T10:00:00Z')).discountAmount)
console.log('after end:', q(Date.parse('2026-12-01T10:00:00Z')).finalPrice)
console.log('wrong term (14):', q(Date.parse('2026-11-26T10:00:00Z'), 14).finalPrice)
console.log(
  'invalid (end before start):',
  JSON.stringify(validateAdPromotionInput({ serviceKey: 'vip', title: 'Акція', discountType: 'percent', discountValue: 10, startsAt: '2026-11-30T10:00', endsAt: '2026-11-29T10:00' })),
)
console.log(
  'fixed bigger than price:',
  resolveAdPrice({ basePrice: 49, serviceKey: 'top', days: 7, promotions: [{ ...promo, serviceKey: 'top', discountType: 'fixed', discountValue: 500 }] }).finalPrice,
)
console.log(
  'paused wins over the clock:',
  liveAdStatus({ ...promo, status: 'paused' }, Date.parse('2026-11-26T10:00:00Z')),
)
process.exit(failed ? 1 : 0)
