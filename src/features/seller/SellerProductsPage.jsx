import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  getMyShop,
  deleteProduct,
  isHiddenByAdmin,
  hiddenByAdmin,
} from '../../services/sellersApi.js'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { normalizeMedia } from '../../lib/media.js'
import { listingTier, tierDaysLeft } from '../../lib/listingTiers.js'
import { attrKey } from '../../data/categoryFields.js'
import SellerLayout, { SellerIcon } from './SellerLayout.jsx'
import SellerProductForm from './SellerProductForm.jsx'
import RealEstateDealsPanel from './RealEstateDealsPanel.jsx'
import PromoteDialog from '../promotion/PromoteDialog.jsx'
import {
  dateOnly,
  money,
  plural,
  productStatus,
  productStatusMeta,
} from './sellerNav.js'

// «Мої товари» — seller listings grid + the «Створити оголошення» composer.
//
// Everything stays aligned with server.js moderation and promotion APIs:
//   • Clean listings publish immediately (`auto_approved`); flagged ones wait
//     in `pending_review` with the exact reasons shown on the card.
//   • Clicking «Створити оголошення» or «Редагувати» opens the multi-section
//     template composer with sticky live preview and completion checklist.

const BASE_PATH = {
  boxes: '/box',
  pallets: '/pallet',
  electronics: '/electronics',
  clothing: '/clothing',
  shoes: '/shoes',
  furniture: '/furniture',
  cars: '/cars',
  realestate: '/realestate',
  services: '/services',
  kids: '/kids',
  other: '/other',
}

const COLLECTION_LABEL = {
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

const FILTERS = [
  { key: 'all', label: 'Усі' },
  { key: 'approved', label: 'Опубліковані' },
  { key: 'pending', label: 'На перевірці' },
  { key: 'rejected', label: 'Відхилені' },
  { key: 'hidden', label: 'Приховані' },
]

// Which tab a listing belongs to. A swept listing is still approved — it is
// simply off the storefront — so it gets its own tab instead of disappearing
// into «Опубліковані», where the seller would wonder why it is not on the site.
const filterKeyOf = (product) =>
  isHiddenByAdmin(product) ? 'hidden' : productStatus(product)

function StatusChip({ product }) {
  // «Приховано» wins over the moderation status: the listing may be perfectly
  // approved and still invisible to every shopper, and that is what matters here.
  if (isHiddenByAdmin(product)) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-bg px-2.5 py-1 font-sans text-[11px] font-bold text-text-muted">
        <SellerIcon name="lock" size={10} />
        Приховано
      </span>
    )
  }
  const meta = productStatusMeta(product)
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-sans text-[11px] font-bold ${meta.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

// The banner a seller sees when the administrator has taken their listings off
// the storefront. Without it the cabinet looks broken — cards that are approved
// but lead nowhere — so it says what happened, that nothing was lost and how to
// ask about it.
function HiddenByAdminNotice({ count, onRefresh }) {
  const { t } = useSiteTexts()
  const telegram = t('site.telegramUrl', 'https://t.me/Box_Pallet')
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-bg text-text-muted">
          <SellerIcon name="lock" size={17} />
        </span>
        <div className="min-w-0">
          <p className="font-sans text-sm font-bold text-text">
            Власник сайту тимчасово приховав ваші оголошення
          </p>
          <p className="mt-1.5 font-sans text-[13px] leading-relaxed text-text-muted">
            Зараз приховано {count} {plural(count, ['оголошення', 'оголошення', 'оголошень'])}:
            покупці їх не бачать, і рекламу придбати не можна. Нічого повторно
            публікувати не треба — фото, ціни й замовлення збережені, а щойно власник
            поверне показ, оголошення знову з’являться в каталозі.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <a
              href={telegram}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-bg px-3.5 py-2 font-sans text-[12px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              <SellerIcon name="chat" size={13} />
              Запитати у власника в Telegram
            </a>
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-bg px-3.5 py-2 font-sans text-[12px] font-bold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
            >
              <SellerIcon name="refresh" size={13} />
              Оновити
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function ExistingListingsGrid({
  loading,
  products,
  shown,
  filter,
  setFilter,
  query,
  setQuery,
  counts,
  confirmId,
  setConfirmId,
  busyId,
  onStartNew,
  onEdit,
  onDelete,
  onPromote,
}) {
  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((item) => {
            const active = filter === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                className={`rounded-lg px-3 py-1.5 font-sans text-xs font-semibold transition-all duration-200 ${
                  active
                    ? 'bg-primary/10 text-primary'
                    : 'text-text-muted hover:bg-bg hover:text-text'
                }`}
              >
                {item.label}
                <span className="ml-1.5 text-[10px] opacity-70">{counts[item.key] ?? 0}</span>
              </button>
            )
          })}
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Пошук за назвою…"
          className="w-full rounded-lg border border-line bg-bg px-3 py-2 font-sans text-sm text-text outline-none transition-colors placeholder:text-text-muted/60 focus:border-primary/60 sm:w-56"
        />
      </div>

      {/* Grid / List */}
      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-32 animate-pulse rounded-2xl bg-surface" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-surface px-6 py-14 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl border border-line bg-bg text-text-muted">
            <SellerIcon name="box" size={22} />
          </div>
          <p className="mt-4 font-sans text-base font-bold text-text">
            {products.length === 0 ? 'Товарів ще немає' : 'Нічого не знайдено'}
          </p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-text-muted">
            {products.length === 0
              ? 'Створіть перше оголошення — додайте фото, опис, ціну та контакти.'
              : 'Спробуйте інший запит або зніміть фільтр.'}
          </p>
          {products.length === 0 && (
            <button
              type="button"
              onClick={() => onStartNew()}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-buy px-5 py-2.5 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              <SellerIcon name="plus" size={15} />
              Створити оголошення
            </button>
          )}
        </div>
      ) : (
        <ul className="grid gap-3.5 md:grid-cols-2">
          {shown.map((product) => {
            const cover = normalizeMedia(product.images, product.video)[0] || null
            const status = productStatus(product)
            const hidden = isHiddenByAdmin(product)
            const basePath = BASE_PATH[product.collection] || '/box'
            const subcategory = product[attrKey('subcategory')]
            const dealType = product[attrKey('dealType')]
            return (
              <li
                key={product.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-4 shadow-sm transition-colors duration-200 hover:border-primary/35"
              >
                <div className="flex gap-3.5">
                  <div className="h-24 w-20 shrink-0 overflow-hidden rounded-xl border border-line bg-bg">
                    {cover ? (
                      <img
                        src={cover.url}
                        alt={product.name}
                        width={cover.width || 160}
                        height={cover.height || 200}
                        loading="lazy"
                        style={{ backgroundColor: cover.avgColor || '#EFEDE8' }}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center text-text-muted">
                        <SellerIcon name="image" size={18} />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <p className="font-sans text-[11px] font-bold uppercase tracking-[0.08em] text-text-muted">
                        {COLLECTION_LABEL[product.collection] || 'Каталог'}
                        {subcategory ? ` · ${subcategory}` : ''}
                      </p>
                      <StatusChip product={product} />
                    </div>

                    <h3 className="mt-1 line-clamp-2 font-sans text-sm font-bold leading-snug text-text sm:text-[15px]">
                      {product.name}
                    </h3>

                    <p className="mt-1 font-sans text-[11px] text-text-muted">
                      {dateOnly(product.createdAt)}
                      {product.city ? ` · ${product.city}` : ''}
                      {dealType ? ` · ${dealType}` : ''}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <span className="font-sans text-base font-extrabold tabular-nums text-price">
                        {money(product.price)}
                      </span>
                      <span
                        className={`font-sans text-[11px] font-bold uppercase tracking-[0.08em] ${
                          product.inStock === false ? 'text-sold' : 'text-buy'
                        }`}
                      >
                        {product.inStock === false ? 'Продано' : 'В наявності'}
                      </span>
                      {listingTier(product) !== 'none' && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[10px] font-extrabold uppercase tracking-[0.1em] text-white ${
                            listingTier(product) === 'vip'
                              ? 'bg-gradient-to-br from-brass-light to-primary'
                              : 'bg-buy'
                          }`}
                        >
                          {listingTier(product) === 'vip' ? 'VIP' : 'ТОП'}
                          <span className="font-semibold normal-case tracking-normal text-white/85">
                            · {tierDaysLeft(product)}{' '}
                            {plural(tierDaysLeft(product), ['день', 'дні', 'днів'])}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {hidden && (
                  <p className="mt-3 rounded-lg border border-line bg-bg px-3 py-2 font-sans text-[12px] leading-relaxed text-text-muted">
                    <span className="font-bold text-text">Приховано адміністратором.</span>{' '}
                    Покупці не бачать це оголошення в каталозі. Редагування й реклама
                    недоступні, доки власник сайту не поверне показ.
                  </p>
                )}

                {status === 'rejected' && product.rejectionReason && (
                  <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] leading-relaxed text-sold">
                    Причина відхилення: {product.rejectionReason}
                  </p>
                )}

                {status === 'pending' &&
                  Array.isArray(product.moderationReasons) &&
                  product.moderationReasons.length > 0 && (
                    <div className="mt-3 rounded-lg border border-secondary/30 bg-secondary/10 px-3 py-2 font-sans text-[12px] leading-relaxed text-secondary">
                      <p className="font-semibold">Автоперевірка помітила:</p>
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {product.moderationReasons.map((reason) => (
                          <li key={reason}>{reason}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  {hidden ? (
                    <button
                      type="button"
                      disabled
                      title="Поки оголошення приховане адміністратором, редагувати його не можна"
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text-muted/60"
                    >
                      <SellerIcon name="edit" size={13} />
                      Редагувати
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onEdit(product)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <SellerIcon name="edit" size={13} />
                      Редагувати
                    </button>
                  )}

                  {status === 'approved' && !hidden && (
                    <Link
                      to={`${basePath}/${product.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                    >
                      <SellerIcon name="external" size={13} />
                      На сайті
                    </Link>
                  )}

                  {hidden && (
                    <span
                      title="Рекламу придбати не можна: оголошення зараз не показується покупцям"
                      className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg bg-bg px-3 py-1.5 font-sans text-xs font-bold text-text-muted/60"
                    >
                      <SellerIcon name="lock" size={12} />
                      Реклама недоступна
                    </span>
                  )}

                  {status === 'approved' && !hidden && (
                    <button
                      type="button"
                      onClick={() => onPromote(product)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-buy px-3 py-1.5 font-sans text-xs font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
                    >
                      <svg
                        width="12"
                        height="12"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M12 19V5" />
                        <path d="M5 12l7-7 7 7" />
                      </svg>
                      {listingTier(product) !== 'none' ? 'Продовжити' : 'Рекламувати'}
                    </button>
                  )}

                  {confirmId === product.id ? (
                    <span className="ml-auto inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDelete(product)}
                        disabled={busyId === product.id}
                        className="rounded-lg bg-sold px-3 py-1.5 font-sans text-xs font-bold text-white transition-all hover:brightness-110 disabled:opacity-60"
                      >
                        {busyId === product.id ? 'Видаляємо…' : 'Так, видалити'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmId('')}
                        className="rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text-muted hover:text-text"
                      >
                        Ні
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmId(product.id)}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text-muted transition-colors hover:border-sold/50 hover:text-sold"
                    >
                      <SellerIcon name="trash" size={13} />
                      Видалити
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export function SellerProductsPanel() {
  const { refreshSeller } = useAuth()
  const [params, setParams] = useSearchParams()
  const composerRef = useRef(null)

  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null) // product | 'new' | null
  const [newDealType, setNewDealType] = useState('')
  // The section a door outside the cabinet asked for («Здати в оренду» on the
  // home page → real estate). Empty means "the form's usual first section".
  const [newCollection, setNewCollection] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const [busyId, setBusyId] = useState('')
  const [promoting, setPromoting] = useState(null)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getMyShop()
      setProducts(Array.isArray(data?.products) ? data.products : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити товари')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  useEffect(() => {
    if (params.get('new') === '1') {
      const collection = params.get('collection') || ''
      const deal = params.get('deal') || ''
      // Both halves of the preset travel together: the section the visitor
      // asked for AND the deal type. The form decides what is valid for the
      // section (see SellerProductForm), so a general type like «Обміняю» is
      // accepted outside real estate too.
      setNewDealType(deal)
      setNewCollection(collection)
      setEditing('new')
      const next = new URLSearchParams(params)
      next.delete('new')
      next.delete('collection')
      next.delete('deal')
      setParams(next, { replace: true })
    }
  }, [params, setParams])

  const startNew = (deal = '') => {
    setNewDealType(deal)
    setNewCollection('')
    setEditing('new')
    setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 30)
  }

  const startEdit = (product) => {
    setNewDealType('')
    setNewCollection('')
    setEditing(product)
    setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 30)
  }

  const counts = useMemo(() => {
    const base = { all: products.length, approved: 0, pending: 0, rejected: 0, hidden: 0 }
    products.forEach((product) => {
      const status = filterKeyOf(product)
      base[status] = (base[status] || 0) + 1
    })
    return base
  }, [products])

  // The listings the administrator swept away. Counted here once so the banner
  // and the head line always name the same number.
  const hiddenProducts = useMemo(() => hiddenByAdmin(products), [products])

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return products
      .filter((product) => (filter === 'all' ? true : filterKeyOf(product) === filter))
      .filter((product) => (needle ? String(product.name).toLowerCase().includes(needle) : true))
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
  }, [products, filter, query])

  async function onSaved(saved) {
    setEditing(null)
    setNewDealType('')
    const published = ['approved', 'auto_approved'].includes(String(saved?.moderationStatus))
    setNotice(
      published
        ? 'Збережено — оголошення опубліковано в каталозі.'
        : 'Оголошення надіслано на перевірку — воно з’явиться в каталозі після схвалення.'
    )
    await reload()
    await refreshSeller()
  }

  async function onDelete(product) {
    setBusyId(product.id)
    try {
      await deleteProduct(product.id)
      setConfirmId('')
      setNotice(`Оголошення «${product.name}» видалено.`)
      await reload()
      await refreshSeller()
    } catch (err) {
      setError(err.message || 'Не вдалося видалити оголошення')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-6">
      {/* Head (when listing view is open) */}
      {!editing && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
              Мої товари
            </h2>
            <p className="mt-1 text-[13px] text-text-muted">
              {products.length} {plural(products.length, ['позиція', 'позиції', 'позицій'])} ·{' '}
              {counts.approved} у каталозі
              {hiddenProducts.length > 0 && ` · ${hiddenProducts.length} приховано`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => startNew()}
            className="inline-flex items-center gap-2 rounded-xl bg-buy px-5 py-2.5 font-sans text-sm font-bold text-white shadow-sm shadow-buy/25 transition-all duration-200 hover:bg-buy-dark active:scale-[0.98]"
          >
            <SellerIcon name="plus" size={15} />
            Створити оголошення
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-buy/30 bg-buy/10 px-4 py-3">
          <p className="font-sans text-sm font-medium text-buy">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="font-sans text-xs font-bold text-buy/70 hover:text-buy"
          >
            Закрити
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-xl border border-sold/30 bg-sold/10 px-4 py-3 font-sans text-sm font-medium text-sold">
          {error}
        </p>
      )}

      {/* The administrator's sweep — a plain explanation instead of an
          unexplained empty shelf. */}
      {!editing && hiddenProducts.length > 0 && (
        <HiddenByAdminNotice count={hiddenProducts.length} onRefresh={reload} />
      )}

      {/* Composer */}
      {editing && (
        <div ref={composerRef}>
          <SellerProductForm
            key={editing === 'new' ? `new-${newCollection}-${newDealType}` : editing.id}
            product={editing === 'new' ? null : editing}
            presetDealType={editing === 'new' ? newDealType : ''}
            presetCollection={editing === 'new' ? newCollection : ''}
            onSaved={onSaved}
            onCancel={() => {
              setEditing(null)
              setNewDealType('')
              setNewCollection('')
            }}
          />
        </div>
      )}

      {/* Real-estate quick start — visible when browsing existing listings */}
      {!editing && <RealEstateDealsPanel products={products} onAdd={startNew} />}

      {/* ExistingListingsGrid */}
      {(!editing || products.length > 0) && (
        <div className={editing ? 'border-t border-line pt-6' : ''}>
          {editing && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-lg font-extrabold text-text">
                  Ваші оголошення ({products.length})
                </h3>
                <p className="font-sans text-[12px] text-text-muted">
                  Натисніть «Редагувати», щоб перемкнутися на іншу картку
                </p>
              </div>
            </div>
          )}

          <ExistingListingsGrid
            loading={loading}
            products={products}
            shown={shown}
            filter={filter}
            setFilter={setFilter}
            query={query}
            setQuery={setQuery}
            counts={counts}
            confirmId={confirmId}
            setConfirmId={setConfirmId}
            busyId={busyId}
            onStartNew={startNew}
            onEdit={startEdit}
            onDelete={onDelete}
            onPromote={setPromoting}
          />
        </div>
      )}

      <p className="rounded-xl border border-line bg-surface px-4 py-3 font-sans text-[12px] leading-relaxed text-text-muted">
        <span className="font-bold text-text">Як працює перевірка.</span> Чисті оголошення
        публікуються одразу після збереження. Якщо автоперевірка помітила неточності або контакти в
        описі, власник перевірить картку вручну (причину ви побачите прямо на картці). Власник
        сайту також може тимчасово приховати всі оголошення користувачів одним перемикачем — тоді
        на картці з’явиться позначка «Приховано», а оголошення знову з’явиться в каталозі, коли
        показ увімкнуть.
      </p>

      {/* Choosing a row only — the money is handled on the receipt screen of
          /payment/tier/:id the button leads to. */}
      <PromoteDialog
        open={Boolean(promoting)}
        listing={promoting}
        onClose={() => setPromoting(null)}
      />
    </div>
  )
}

export default function SellerProductsPage() {
  return (
    <SellerLayout>
      <SellerProductsPanel />
    </SellerLayout>
  )
}
