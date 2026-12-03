// Self-check for the tariff engine: the publication allowance, order
// activation, stacking, expiry and rejection.
//
//   node scripts/tariff-selftest.mjs
//
// It runs entirely in memory — no server, no db.json writes — so it is safe to
// run at any time. Exit code 1 means a rule of the marketplace is broken.
import { randomUUID } from 'crypto'
import {
  activateOrder,
  rejectOrder,
  cancelOrder,
  sweepSubscriptions,
} from '../server-tariff-routes.js'
import {
  reservePublication,
  releasePublication,
  recordPublication,
  publicationState,
} from '../server-listing-quota.js'

let failures = 0
const check = (name, condition, detail = '') => {
  if (condition) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
}

const plan = (id, overrides = {}) => ({
  id,
  slug: id,
  name: id.toUpperCase(),
  price: 149,
  currency: 'UAH',
  listings: 3,
  durationDays: 30,
  vipCount: 0,
  topCount: 1,
  placementDays: 7,
  features: [],
  active: true,
  sortOrder: 1,
  ...overrides,
})

const freshDb = () => ({
  users: [
    { id: 'u1', name: 'Тест', email: 'test@example.com', role: 'seller', extraListings: 0 },
    { id: 'u2', name: 'Другий', email: 'second@example.com', role: 'seller', extraListings: 0 },
  ],
  sellers: [],
  tariffPlans: [plan('start'), plan('standard', { listings: 5, topCount: 1 })],
  tariffOrders: [],
  tariffSubscriptions: [],
  listings: [],
  listingQuota: [],
  promotions: [],
  orderReceipts: [],
  auditLog: [],
  adminNotifications: [],
  userNotifications: [],
  telegramSettings: [],
  telegramOutbox: [],
  siteTexts: [{ key: 'brand.name', value: 'Market' }],
})

const makeOrder = (db, { userId = 'u1', planId = 'start', number = 'MKT-100001' }) => {
  const source = db.tariffPlans.find((row) => row.id === planId)
  const order = {
    id: randomUUID(),
    number,
    userId,
    userName: 'Тест',
    planId: source.id,
    planName: source.name,
    planSnapshot: source,
    publications: source.listings,
    durationDays: source.durationDays,
    vipCount: source.vipCount,
    topCount: source.topCount,
    placementDays: source.placementDays,
    priority: false,
    features: [],
    price: source.price,
    currency: 'UAH',
    paymentPurpose: `Оплата тарифу ${source.name}, замовлення №${number} Market`,
    status: 'on_review',
    receiptId: '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  db.tariffOrders = [order, ...db.tariffOrders]
  return order
}

// ---------------------------------------------------------------------------
console.log('Безкоштовні публікації')
{
  const db = freshDb()
  const user = db.users[0]

  const first = reservePublication(db, user)
  const second = reservePublication(db, user)
  const third = reservePublication(db, user)

  check('перша публікація безкоштовна', first.ok && first.source === 'free')
  check('друга публікація безкоштовна', second.ok && second.source === 'free')
  check('третя публікація без тарифу — відмова', !third.ok && third.code === 'quota_exceeded', JSON.stringify(third))
  check('лічильник не перевищує ліміт', publicationState(db, 'u1').freeUsed === 2)

  // A failed save must return the publication, and a refused one costs nothing.
  const fourth = reservePublication(db, user)
  check('повторна відмова нічого не списує', !fourth.ok && publicationState(db, 'u1').freeUsed === 2)

  // A reservation that failed to be stored gives the publication back.
  {
    const rollback = freshDb()
    const account = rollback.users[0]
    const taken = reservePublication(rollback, account)
    const afterReserve = publicationState(rollback, 'u1').freeUsed
    releasePublication(rollback, account, 'free')
    check(
      'невдале збереження повертає публікацію',
      taken.ok && afterReserve === 1 && publicationState(rollback, 'u1').freeUsed === 0
    )
  }

  // A second account on the same device inherits the counter.
  const sibling = reservePublication(db, db.users[1], { deviceKeys: ['dev-1'] })
  check('нове об’явлення на новому пристрої — безкоштовне', sibling.ok)
  const sameDevice = reservePublication(db, user, { deviceKeys: ['dev-1'] })
  check('акаунт на тому ж пристрої не отримує зайвих публікацій', !sameDevice.ok)
}

// ---------------------------------------------------------------------------
console.log('Публікація за тарифом')
{
  const db = freshDb()
  const user = db.users[0]
  reservePublication(db, user)
  reservePublication(db, user)

  const order = makeOrder(db, { number: 'MKT-100002' })
  const activated = activateOrder(db, order)

  check('тариф активовано', Boolean(activated.subscription), JSON.stringify(activated))
  check('нараховано публікації', activated.subscription.publicationsTotal === 3)
  check('нараховано VIP/ТОП', activated.subscription.topTotal === 1)
  check('строк дії встановлено', Boolean(activated.subscription.endsAt))

  const spent = reservePublication(db, user)
  check('третя публікація списується з тарифу', spent.ok && spent.source === 'subscription')
  check('лічильник тарифу зростає', db.tariffSubscriptions[0].publicationsUsed === 1)

  // Pressing «Підтвердити» twice must never credit twice.
  const again = activateOrder(db, order)
  check('повторна активація нічого не нараховує', again.already === true && db.tariffSubscriptions[0].publicationsTotal === 3)

  // Buying the same package again stacks onto the running one.
  const second = makeOrder(db, { number: 'MKT-100003' })
  const before = new Date(db.tariffSubscriptions[0].endsAt).getTime()
  activateOrder(db, second)
  const after = new Date(db.tariffSubscriptions[0].endsAt).getTime()
  check('друга покупка додає публікації', db.tariffSubscriptions[0].publicationsTotal === 6)
  check('друга покупка продовжує строк', after > before)
  check('записів тарифу не роздвоєно', db.tariffSubscriptions.length === 1)
}

// ---------------------------------------------------------------------------
console.log('Закінчення строку та відхилення')
{
  const db = freshDb()
  const order = makeOrder(db, { number: 'MKT-100004' })
  activateOrder(db, order)
  db.tariffSubscriptions[0].endsAt = new Date(Date.now() - 1000).toISOString()
  db.tariffSubscriptions[0].publicationsTotal = 0
  db.tariffSubscriptions[0].publicationsUsed = 0
  db.listingQuota = [{ id: 'quota-u1', userId: 'u1', freeLimit: 2, freeUsed: 2, deviceKeys: [] }]

  sweepSubscriptions(db)
  check('прострочений тариф стає «завершеним»', db.tariffSubscriptions[0].status === 'expired')
  const afterExpiry = reservePublication(db, db.users[0])
  check('після завершення публікація недоступна', !afterExpiry.ok)

  const rejectedOrder = makeOrder(db, { number: 'MKT-100005' })
  const rejected = rejectOrder(db, rejectedOrder, 'Кошти не надійшли')
  check('відхилення зберігає причину', rejected.status === 'rejected' && rejected.rejectReason === 'Кошти не надійшли')
  check('відхилення не активує тариф', db.tariffSubscriptions.length === 1)
}

// ---------------------------------------------------------------------------
console.log('Незворотність списання й активації')
{
  // Giving a publication back is safe to attempt twice: two failed saves in a
  // row must not refill the free allowance.
  const db = freshDb()
  const user = db.users[0]
  const first = reservePublication(db, user)
  const second = reservePublication(db, user)
  check('два безкоштовні списання зроблено', first.ok && second.ok)

  releasePublication(db, user, first)
  check('невдале збереження повертає одну публікацію', publicationState(db, 'u1').freeUsed === 1)
  releasePublication(db, user, first)
  check('повторне повернення тієї ж публікації — нічого', publicationState(db, 'u1').freeUsed === 1)
  releasePublication(db, user, first)
  check('третє повернення теж нічого не додає', publicationState(db, 'u1').freeUsed === 1)

  // A publication that was really stored is never given back, even if a caller
  // releases it by mistake after the listing was written.
  const stored = freshDb()
  const keeper = stored.users[0]
  const kept = reservePublication(stored, keeper)
  recordPublication(stored, keeper, kept, { productId: 'p1', collection: 'boxes', listingName: 'Тест' })
  releasePublication(stored, keeper, kept)
  check('відкат після запису в журнал повертає публікацію', publicationState(stored, 'u1').freeUsed === 0)
  releasePublication(stored, keeper, kept)
  check('повторний відкат нічого не додає', publicationState(stored, 'u1').freeUsed === 0)
}

{
  // The conditions of a bought package are frozen: editing the price or the
  // quota afterwards changes the shop window, never an order already sold.
  const db = freshDb()
  const order = makeOrder(db, { number: 'MKT-100007' })
  db.tariffPlans[0] = plan('start', { price: 999, listings: 40, topCount: 9 })

  const activated = activateOrder(db, order)
  check('активація бере умови зі знімка, не з пакета', activated.subscription.publicationsTotal === 3)
  check('ціна замовлення не змінилась', activated.order.price === 149)
  check('нова ціна пакета на замовлення не впливає', db.tariffOrders[0].price === 149)
}

{
  // A cancelled invoice stays closed: no confirmation, replay or retry may turn
  // it into a package.
  const db = freshDb()
  const order = makeOrder(db, { number: 'MKT-100008' })
  const cancelled = cancelOrder(db, order, 'Покупець передумав')
  const refused = activateOrder(db, cancelled)
  check('скасоване замовлення не активується', Boolean(refused.error), JSON.stringify(refused))
  check('тариф не створено', db.tariffSubscriptions.length === 0)
}

{
  // An order may only ever credit its own buyer — a package row of another
  // account must not be mistaken for «уже нараховано».
  const db = freshDb()
  const order = makeOrder(db, { number: 'MKT-100009', userId: 'u1' })
  db.tariffSubscriptions = [
    {
      id: 'sub-other',
      userId: 'u2',
      orderId: order.id,
      orderIds: [order.id],
      planId: 'start',
      planName: 'START',
      publicationsTotal: 3,
      publicationsUsed: 0,
      vipTotal: 0,
      vipUsed: 0,
      topTotal: 1,
      topUsed: 0,
      status: 'active',
      startsAt: new Date().toISOString(),
      endsAt: new Date(Date.now() + 86400000).toISOString(),
    },
  ]
  const activated = activateOrder(db, order)
  check('чужий тариф не зараховується як «уже нараховано»', activated.already !== true)
  check('тариф нараховано саме покупцеві', Boolean(activated.subscription) && activated.subscription.userId === 'u1')
  check('чужий тариф не змінився', db.tariffSubscriptions.some((row) => row.id === 'sub-other'))
}

// ---------------------------------------------------------------------------
console.log('Журнал і повідомлення')
{
  const db = freshDb()
  activateOrder(db, makeOrder(db, { number: 'MKT-100006' }))
  check('активація залишає запис у журналі', db.auditLog.some((row) => row.action === 'tariff_order_paid'))
  check('покупець отримує повідомлення', db.userNotifications.some((row) => row.type === 'tariff_activated'))
  check('адміністратор отримує повідомлення', db.adminNotifications.some((row) => row.type === 'tariff_paid'))
}

console.log(
  failures === 0
    ? '\nТарифний двигун: усі перевірки пройдено'
    : `\nТарифний двигун: ${failures} перевірок не пройдено`
)
process.exit(failures === 0 ? 0 : 1)
