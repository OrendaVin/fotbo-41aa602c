import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list, patch } from '../../services/api.js'
import PresenceBadge from '../../components/ui/PresenceBadge.jsx'
import PresenceAvatar from '../../components/ui/PresenceAvatar.jsx'
import { formatDateTimeUk } from '../../lib/format.js'
import { AdminIcon, TONE_CLASSES, plural } from './adminNav.js'
import { PRODUCT_SECTIONS } from './panels.js'

// «Перевірка продавців» — the queue where the owner decides who may sell.
//
// A shop registers itself on the site and lands here with status "pending":
// nothing it publishes reaches buyers until the owner approves it. The screen
// shows the shop's own words (name, city, phone, description), what it already
// has in the catalogue, and two decisions — approve, or reject with a reason
// the seller reads in their cabinet.
//
// Approving a shop does NOT approve its products: each product is checked on
// «Перевірка товарів», so a shop can be trusted while a single listing is not.

const STATUS_TABS = [
  { value: 'pending', label: 'На перевірці' },
  { value: 'approved', label: 'Підтверджені' },
  { value: 'rejected', label: 'Відхилені' },
  { value: 'all', label: 'Усі' },
]

const STATUS_META = {
  pending: { label: 'На перевірці', tone: 'new' },
  approved: { label: 'Підтверджений', tone: 'done' },
  rejected: { label: 'Відхилений', tone: 'danger' },
}

const statusOf = (seller) => String(seller?.status || 'pending')

function Chip({ label, tone = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      }`}
    >
      {label}
    </span>
  )
}

function Stars({ value }) {
  const rating = Math.max(0, Math.min(5, Number(value) || 0))
  if (!rating) return <span className="text-text-muted">без оцінки</span>
  return (
    <span className="whitespace-nowrap text-primary" title={`${rating.toFixed(1)} з 5`}>
      {'★'.repeat(Math.round(rating))}
      <span className="text-text-muted/40">{'★'.repeat(5 - Math.round(rating))}</span>
      <span className="ml-1 text-xs font-semibold text-text-muted">{rating.toFixed(1)}</span>
    </span>
  )
}

function Avatar({ seller }) {
  return (
    <PresenceAvatar
      name={seller.name}
      avatarUrl={seller.avatarUrl}
      lastSeenAt={seller.lastSeenAt}
      isOnline={seller.isOnline}
      size="lg"
    />
  )
}

export default function SellerModeration() {
  const [sellers, setSellers] = useState([])
  const [products, setProducts] = useState([])
  const [reviews, setReviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [tab, setTab] = useState('pending')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState('')
  const [rejectingId, setRejectingId] = useState('')
  const [reason, setReason] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    // Every catalog section is read, so a shop selling clothes or cars is counted
    // exactly like one selling boxes.
    Promise.all([
      list('sellers').catch(() => []),
      list('sellerReviews').catch(() => []),
      ...PRODUCT_SECTIONS.map(({ collection }) => list(collection).catch(() => [])),
    ])
      .then(([sellerRows, reviewRows, ...productRows]) => {
        setSellers(Array.isArray(sellerRows) ? sellerRows : [])
        setProducts(productRows.flatMap((rows) => (Array.isArray(rows) ? rows : [])))
        setReviews(Array.isArray(reviewRows) ? reviewRows : [])
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(reload, [reload])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  // Per-shop numbers: how much is already in the catalogue and how much of it
  // still waits for a decision — the two facts that make an approval informed.
  const statsBySeller = useMemo(() => {
    const map = new Map()
    for (const product of products) {
      const id = String(product.sellerId || '')
      if (!id) continue
      const entry = map.get(id) || { total: 0, approved: 0, pending: 0 }
      entry.total += 1
      const status = String(product.moderationStatus || 'pending')
      if (status === 'approved') entry.approved += 1
      if (status === 'pending') entry.pending += 1
      map.set(id, entry)
    }
    return map
  }, [products])

  const reviewsBySeller = useMemo(() => {
    const map = new Map()
    for (const review of reviews) {
      const id = String(review.sellerId || '')
      map.set(id, (map.get(id) || 0) + 1)
    }
    return map
  }, [reviews])

  const counts = useMemo(() => {
    const base = { pending: 0, approved: 0, rejected: 0, all: sellers.length }
    for (const seller of sellers) {
      const status = statusOf(seller)
      if (base[status] != null) base[status] += 1
    }
    return base
  }, [sellers])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return sellers
      .filter((seller) => (tab === 'all' ? true : statusOf(seller) === tab))
      .filter((seller) => {
        if (!q) return true
        return [seller.name, seller.city, seller.phone, seller.description]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      })
      .sort((a, b) => {
        const order = { pending: 0, rejected: 1, approved: 2 }
        const diff = (order[statusOf(a)] ?? 9) - (order[statusOf(b)] ?? 9)
        if (diff !== 0) return diff
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      })
  }, [sellers, tab, query])

  async function decide(seller, status, rejectionReason = '') {
    setBusyId(seller.id)
    try {
      await patch('sellers', seller.id, {
        status,
        rejectionReason: status === 'rejected' ? rejectionReason : '',
      })
      setRejectingId('')
      setReason('')
      setNotice(
        status === 'approved'
          ? `Магазин «${seller.name}» підтверджено — він з’явився в розділі «Продавці». Тепер перевірте його товари.`
          : status === 'rejected'
            ? `Магазин «${seller.name}» відхилено. Продавець побачить причину у своєму кабінеті.`
            : `Магазин «${seller.name}» повернуто на перевірку.`,
      )
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>Продавці та перевірка</span>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">Перевірка продавців</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Перевірка продавців
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Магазини, які подали заявку на продаж. Підтверджений магазин з’являється в розділі «Продавці»,
            отримує свою сторінку й може додавати товари. Відхилений — не показується покупцям, а причина
            видна продавцеві в кабінеті.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${counts.pending} ${plural(counts.pending, 'заявка чекає', 'заявки чекають', 'заявок чекають')} рішення`}
          </p>
        </div>
        <Link
          to="/admin/moderation/products"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
        >
          <AdminIcon name="box" className="h-4 w-4" />
          Перевірка товарів
        </Link>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      {/* Tabs + search */}
      <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((item) => {
              const active = tab === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setTab(item.value)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-white shadow-sm shadow-primary/20'
                      : 'border border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {item.label}
                  <span className={`ml-1.5 text-xs ${active ? 'text-white/80' : 'text-text-muted/70'}`}>
                    {counts[item.value] ?? 0}
                  </span>
                </button>
              )
            })}
          </div>

          <div className="relative flex-1 lg:max-w-xs lg:ml-auto">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              <AdminIcon paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']} className="h-4 w-4" />
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук за назвою, містом, телефоном…"
              className="w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      </div>

      {/* Queue */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-40 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : !shown.length ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-buy/10 text-buy">
            <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-5 w-5" />
          </span>
          <p className="mt-4 font-serif text-lg font-bold text-text">
            {tab === 'pending' ? 'Нових заявок немає' : 'Тут порожньо'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            {tab === 'pending'
              ? 'Усі заявки розглянуто. Щойно магазин зареєструється на сайті, він з’явиться тут.'
              : 'У цій групі немає жодного магазину.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((seller) => {
            const status = statusOf(seller)
            const meta = STATUS_META[status] || STATUS_META.pending
            const stats = statsBySeller.get(String(seller.id)) || { total: 0, approved: 0, pending: 0 }
            const reviewCount = reviewsBySeller.get(String(seller.id)) || 0
            const busy = busyId === seller.id
            const rejecting = rejectingId === seller.id

            return (
              <article key={seller.id} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="flex flex-col gap-4 p-5 sm:flex-row">
                  <Avatar seller={seller} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-serif text-lg font-bold text-text">{seller.name || 'Без назви'}</h2>
                      <Chip label={meta.label} tone={meta.tone} />
                      {seller.city && (
                        <span className="text-xs font-medium text-text-muted">{seller.city}</span>
                      )}
                    </div>

                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                      {seller.phone ? (
                        <span className="font-mono text-[13px] font-semibold text-text">{seller.phone}</span>
                      ) : (
                        <span className="text-danger">телефон не вказано</span>
                      )}
                      <span>Зареєстрований: {formatDateTimeUk(seller.createdAt)}</span>
                      <PresenceBadge lastSeenAt={seller.lastSeenAt} isOnline={seller.isOnline} />
                    </p>

                    {seller.description && (
                      <p className="mt-2 line-clamp-3 max-w-2xl text-sm leading-relaxed text-text-muted">
                        {seller.description}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-text-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <AdminIcon name="box" className="h-3.5 w-3.5" />
                        {stats.total
                          ? `${stats.approved} ${plural(stats.approved, 'товар', 'товари', 'товарів')} у продажу${
                              stats.pending ? ` · ${stats.pending} на перевірці` : ''
                            }`
                          : 'товарів ще немає'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Stars value={seller.rating} />
                        <span>· {reviewCount} {plural(reviewCount, 'відгук', 'відгуки', 'відгуків')}</span>
                      </span>
                    </div>

                    {status === 'rejected' && seller.rejectionReason && (
                      <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger">
                        Причина відхилення: {seller.rejectionReason}
                      </p>
                    )}

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold">
                      {seller.slug && (
                        <a
                          href={`/seller/${seller.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary transition-colors hover:text-accent"
                        >
                          Сторінка магазину
                          <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3 w-3" />
                        </a>
                      )}
                      <Link
                        to={`/admin/moderation/products?seller=${seller.id}`}
                        className="inline-flex items-center gap-1 text-text-muted transition-colors hover:text-primary"
                      >
                        Товари магазину
                        <AdminIcon paths={['M5 12h14', 'M13 6l6 6-6 6']} className="h-3 w-3" />
                      </Link>
                      <Link
                        to={`/admin/sellers/${seller.id}`}
                        className="inline-flex items-center gap-1 text-text-muted transition-colors hover:text-primary"
                      >
                        Картка магазину
                      </Link>
                    </div>
                  </div>

                  {/* Decisions */}
                  <div className="flex shrink-0 flex-col gap-2 sm:w-48">
                    {status !== 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => decide(seller, 'approved')}
                        className="rounded-lg bg-buy px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
                      >
                        {busy ? 'Зберігаємо…' : 'Підтвердити магазин'}
                      </button>
                    )}
                    {status !== 'rejected' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setRejectingId(rejecting ? '' : seller.id)
                          setReason(seller.rejectionReason || '')
                        }}
                        className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                      >
                        {rejecting ? 'Скасувати' : 'Відхилити'}
                      </button>
                    )}
                    {status === 'approved' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => decide(seller, 'pending')}
                        className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
                      >
                        На перевірку
                      </button>
                    )}
                  </div>
                </div>

                {/* Rejection reason — the seller reads this in their cabinet */}
                {rejecting && (
                  <div className="border-t border-line bg-bg/60 px-5 py-4">
                    <label
                      htmlFor={`reason-${seller.id}`}
                      className="mb-1.5 block text-sm font-semibold text-text"
                    >
                      Що виправити продавцеві
                    </label>
                    <textarea
                      id={`reason-${seller.id}`}
                      rows={3}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Наприклад: не вказано телефон, опис магазину не відповідає товарам, немає фото."
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          decide(
                            seller,
                            'rejected',
                            reason.trim() || 'Заявку відхилено. Зв’яжіться з нами, щоб уточнити деталі.',
                          )
                        }
                        className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition hover:bg-danger disabled:opacity-50"
                      >
                        Відхилити заявку
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId('')
                          setReason('')
                        }}
                        className="rounded-lg px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:text-primary"
                      >
                        Скасувати
                      </button>
                      <span className="text-xs text-text-muted">
                        Причину побачить продавець у своєму кабінеті.
                      </span>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
