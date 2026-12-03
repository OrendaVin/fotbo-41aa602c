import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { list, patch } from '../../services/api.js'
import { normalizeMedia } from '../../lib/media.js'
import { MAX_PHOTOS } from '../../lib/photoLimit.js'
import { AdminIcon, TONE_CLASSES, dateOnly, money, plural } from './adminNav.js'

// «Перевірка товарів» — every listing a seller has published, waiting for the
// owner's decision. A seller's product is invisible to buyers until it is
// approved here; editing an approved product sends it back to this queue.
//
// The owner's own catalogue items (no sellerId) never appear: they are edited
// directly in «Бокси» / «Палети» and need no review.

const STATUS_TABS = [
  { value: 'pending', label: 'На перевірці' },
  { value: 'approved', label: 'Схвалені' },
  { value: 'rejected', label: 'Відхилені' },
  { value: 'all', label: 'Усі' },
]

const STATUS_META = {
  pending: { label: 'На перевірці', tone: 'new' },
  approved: { label: 'Схвалено', tone: 'done' },
  rejected: { label: 'Відхилено', tone: 'danger' },
}

// The automatic screening adds two statuses of its own: `pending_review` is a
// listing waiting for the owner (the same queue as `pending`), `auto_approved`
// is already live (the same as `approved`). The panel speaks the owner's two
// words, so both are folded here once.
const statusOf = (product) => {
  const raw = String(product?.moderationStatus || 'pending')
  if (raw === 'pending_review') return 'pending'
  if (raw === 'auto_approved') return 'approved'
  return raw
}

// The section label shown on each moderation card.
const SECTION_LABEL = {
  boxes: 'Бокси',
  pallets: 'Палети',
  electronics: 'Електроніка',
  clothing: 'Одяг',
  shoes: 'Взуття',
  furniture: 'Меблі',
  cars: 'Автомобілі',
  realestate: 'Нерухомість',
  services: 'Послуги',
  kids: 'Дитяче',
  other: 'Інше',
}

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

// The whole photo set of a listing, so the owner judges the listing by what the
// buyer will actually see — not by one cropped cover. The first photo is marked
// «Головне»: it is the one the catalog card shows. Clicking any photo opens it
// full size in a new tab, which is the only way to check a detail on a phone.
function PhotoStrip({ media, name }) {
  const photos = media.filter((item) => item.type !== 'video')
  const videos = media.filter((item) => item.type === 'video')
  const total = photos.length + videos.length

  if (!total) {
    return (
      <p className="rounded-lg border border-dashed border-line bg-bg/60 px-3 py-2 text-xs text-text-muted">
        Продавець не додав жодного фото
      </p>
    )
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">Фото об’явлення</p>
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted tabular-nums">
          {photos.length} з {MAX_PHOTOS}
          {videos.length > 0 && ` · відео ${videos.length}`}
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {photos.map((photo, i) => (
          <a
            key={`${photo.url}-${i}`}
            href={photo.url}
            target="_blank"
            rel="noreferrer"
            title={i === 0 ? 'Головне фото — його бачить покупець у каталозі' : `Фото ${i + 1}`}
            className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition hover:opacity-90 sm:h-20 sm:w-20 ${
              i === 0 ? 'border-primary' : 'border-line'
            }`}
          >
            <img
              src={photo.url}
              alt={`${name || 'Товар'} — фото ${i + 1}`}
              loading="lazy"
              style={{ backgroundColor: photo.avgColor || '#EFEDE8' }}
              className="h-full w-full object-cover"
            />
            {i === 0 && (
              <span className="absolute inset-x-0 bottom-0 bg-primary/90 py-0.5 text-center text-[9px] font-bold uppercase tracking-[0.08em] text-white">
                Головне
              </span>
            )}
          </a>
        ))}

        {videos.map((video, i) => (
          <a
            key={`${video.url}-${i}`}
            href={video.url}
            target="_blank"
            rel="noreferrer"
            title="Відео об’явлення"
            className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 border-line bg-dark/80 sm:h-20 sm:w-20"
          >
            <video src={video.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
            <span className="absolute inset-0 grid place-items-center text-white">
              <AdminIcon paths={['M8 5v14l11-7z']} className="h-4 w-4" />
            </span>
          </a>
        ))}
      </div>
    </div>
  )
}

export default function ProductModeration() {
  const [params, setParams] = useSearchParams()
  const sellerFilter = params.get('seller') || ''

  const [products, setProducts] = useState([])
  const [sellers, setSellers] = useState([])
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
    // Moderation covers every catalog section a seller can list in.
    const SECTIONS = [
      { collection: 'boxes', basePath: '/box' },
      { collection: 'pallets', basePath: '/pallet' },
      { collection: 'electronics', basePath: '/electronics' },
      { collection: 'clothing', basePath: '/clothing' },
      { collection: 'shoes', basePath: '/shoes' },
      { collection: 'furniture', basePath: '/furniture' },
      { collection: 'cars', basePath: '/cars' },
      { collection: 'realestate', basePath: '/realestate' },
      { collection: 'services', basePath: '/services' },
      { collection: 'kids', basePath: '/kids' },
      { collection: 'other', basePath: '/other' },
    ]

    Promise.all([
      ...SECTIONS.map(({ collection }) => list(collection).catch(() => [])),
      list('sellers').catch(() => []),
    ])
      .then((results) => {
        const sellerRows = results[results.length - 1]
        const rows = SECTIONS.flatMap(({ collection, basePath }, index) =>
          (Array.isArray(results[index]) ? results[index] : []).map((item) => ({
            ...item,
            collection,
            basePath,
          }))
        )
        setProducts(rows.filter((item) => item.sellerId))
        setSellers(Array.isArray(sellerRows) ? sellerRows : [])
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

  const sellerById = useMemo(() => {
    const map = new Map()
    for (const seller of sellers) map.set(String(seller.id), seller)
    return map
  }, [sellers])

  const scoped = useMemo(
    () => (sellerFilter ? products.filter((item) => String(item.sellerId) === sellerFilter) : products),
    [products, sellerFilter],
  )

  const counts = useMemo(() => {
    const base = { pending: 0, approved: 0, rejected: 0, all: scoped.length }
    for (const product of scoped) {
      const status = statusOf(product)
      if (base[status] != null) base[status] += 1
    }
    return base
  }, [scoped])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return scoped
      .filter((product) => (tab === 'all' ? true : statusOf(product) === tab))
      .filter((product) => {
        if (!q) return true
        const seller = sellerById.get(String(product.sellerId))
        return [product.name, product.country, product.description, seller?.name]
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
  }, [scoped, tab, query, sellerById])

  // The shop's public counter must match what buyers can actually see, so it is
  // recomputed after every decision instead of drifting.
  async function syncSellerCount(sellerId) {
    if (!sellerId) return
    const approved = products.filter(
      (item) => String(item.sellerId) === String(sellerId) && statusOf(item) === 'approved',
    ).length
    try {
      await patch('sellers', sellerId, { productsCount: approved })
    } catch {
      /* the counter is cosmetic — a failed sync must not block the decision */
    }
  }

  async function decide(product, status, rejectionReason = '') {
    setBusyId(product.id)
    try {
      await patch(product.collection, product.id, {
        moderationStatus: status,
        rejectionReason: status === 'rejected' ? rejectionReason : '',
      })
      setRejectingId('')
      setReason('')
      setNotice(
        status === 'approved'
          ? `«${product.name}» схвалено — товар з’явився в каталозі та на сторінці магазину.`
          : status === 'rejected'
            ? `«${product.name}» відхилено. Продавець побачить причину в кабінеті.`
            : `«${product.name}» повернуто на перевірку.`,
      )
      await syncSellerCount(product.sellerId)
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  const filteredSeller = sellerFilter ? sellerById.get(sellerFilter) : null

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
        <span className="font-semibold text-text">Перевірка товарів</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Перевірка товарів
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Товари, які додали продавці. Покупець бачить позицію лише після схвалення. Якщо продавець
            відредагував схвалений товар, він автоматично повертається сюди на повторну перевірку.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${counts.pending} ${plural(counts.pending, 'товар чекає', 'товари чекають', 'товарів чекають')} рішення`}
          </p>
        </div>
        <Link
          to="/admin/moderation/sellers"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
        >
          <AdminIcon name="shield" className="h-4 w-4" />
          Перевірка продавців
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

      {/* Shop filter — set when the owner arrives from a shop's card */}
      {filteredSeller && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3">
          <span className="text-sm text-text">
            Показано товари магазину <strong>{filteredSeller.name}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(params)
              next.delete('seller')
              setParams(next, { replace: true })
            }}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary"
          >
            Показати всі магазини
          </button>
        </div>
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

          <div className="relative flex-1 lg:ml-auto lg:max-w-xs">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              <AdminIcon paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']} className="h-4 w-4" />
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук за назвою або магазином…"
              className="w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      </div>

      {/* Queue */}
      {loading ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : !shown.length ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-buy/10 text-buy">
            <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-5 w-5" />
          </span>
          <p className="mt-4 font-serif text-lg font-bold text-text">
            {tab === 'pending' ? 'Черга порожня' : 'Тут порожньо'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            {tab === 'pending'
              ? 'Усі товари продавців перевірено. Нова позиція з’явиться тут одразу після публікації в кабінеті продавця.'
              : 'У цій групі немає жодного товару.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map((product) => {
            const status = statusOf(product)
            const meta = STATUS_META[status] || STATUS_META.pending
            const seller = sellerById.get(String(product.sellerId))
            const media = normalizeMedia(product.images, product.video)
            const busy = busyId === product.id
            const rejecting = rejectingId === product.id

            return (
              <article key={`${product.collection}-${product.id}`} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip label={meta.label} tone={meta.tone} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                        {SECTION_LABEL[product.collection] || 'Каталог'}
                      </span>
                    </div>

                    <h2 className="mt-1.5 line-clamp-2 font-sans text-sm font-bold leading-snug text-text">
                      {product.name || 'Без назви'}
                    </h2>

                    <p className="mt-1 font-sans text-base font-extrabold text-text">{money(product.price)}</p>

                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                      <span className="font-semibold text-text">{seller?.name || 'Магазин видалено'}</span>
                      {seller?.city && <span>· {seller.city}</span>}
                      {product.country && <span>· {product.country}</span>}
                      <span>· {dateOnly(product.createdAt)}</span>
                    </p>

                    {product.description && (
                      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-text-muted">
                        {product.description}
                      </p>
                    )}

                    <div className="mt-2.5">
                      <PhotoStrip media={media} name={product.name} />
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-semibold">
                      <Link
                        to={`/admin/${product.collection}/${product.id}`}
                        className="inline-flex items-center gap-1 text-primary transition-colors hover:text-accent"
                      >
                        Редагувати товар
                      </Link>
                      {product.slug && (
                        <a
                          href={`${product.basePath}/${product.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-text-muted transition-colors hover:text-primary"
                        >
                          На сайті
                          <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3 w-3" />
                        </a>
                      )}
                      {seller && (
                        <Link
                          to={`/admin/moderation/products?seller=${seller.id}`}
                          className="inline-flex items-center gap-1 text-text-muted transition-colors hover:text-primary"
                        >
                          Усі товари магазину
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                {status === 'rejected' && product.rejectionReason && (
                  <p className="mx-4 mb-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs leading-relaxed text-danger">
                    Причина відхилення: {product.rejectionReason}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-line bg-bg/40 px-4 py-3">
                  {status !== 'approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(product, 'approved')}
                      className="rounded-lg bg-buy px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
                    >
                      {busy ? 'Зберігаємо…' : 'Схвалити'}
                    </button>
                  )}
                  {status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectingId(rejecting ? '' : product.id)
                        setReason(product.rejectionReason || '')
                      }}
                      className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                    >
                      {rejecting ? 'Скасувати' : 'Відхилити'}
                    </button>
                  )}
                  {status === 'approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(product, 'pending')}
                      className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-text-muted transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
                    >
                      На перевірку
                    </button>
                  )}
                </div>

                {rejecting && (
                  <div className="border-t border-line bg-bg/60 px-4 py-3">
                    <label htmlFor={`reason-${product.id}`} className="mb-1.5 block text-sm font-semibold text-text">
                      Що виправити продавцеві
                    </label>
                    <textarea
                      id={`reason-${product.id}`}
                      rows={3}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Наприклад: фото не відповідає опису, не вказано стан товару, ціна виглядає помилковою."
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          decide(
                            product,
                            'rejected',
                            reason.trim() || 'Товар не пройшов перевірку. Виправте опис і фото та надішліть знову.',
                          )
                        }
                        className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition hover:bg-danger disabled:opacity-50"
                      >
                        Відхилити товар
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
