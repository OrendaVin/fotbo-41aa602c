import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { normalizeMedia } from '../../lib/media.js'
import { MODERATION, isAwaitingReview } from '../../lib/listingValidation.js'
import { formatDateTimeUk as dateTime } from '../../lib/format.js'
import { fetchModerationQueue, decideListing, listModerationLog } from '../../services/moderationApi.js'
import { AdminIcon, TONE_CLASSES, money, plural } from './adminNav.js'

// «Черга перевірки» — the listings the automatic check did not dare publish.
//
// A seller submits a listing; the server screens the e-mail, the phone, the name
// and the text (src/lib/listingValidation.js). A clean listing goes live at once
// and never appears here. A suspicious one is saved as `pending_review` with the
// reasons the check found, and waits for the owner's decision on this screen.
//
// The owner reads the listing exactly as a buyer would — photo, price, the
// seller's own words — plus the reasons, the suspicion score and who submitted
// it. Two verdicts: approve (it appears in the catalog) or reject with a reason
// the seller reads in their cabinet. Every verdict is written to the log.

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

const TABS = [
  { value: 'review', label: 'Автоперевірка' },
  { value: 'pending', label: 'Без перевірки' },
  { value: 'all', label: 'Усі на розгляді' },
]

const statusOf = (row) => String(row?.moderationStatus || MODERATION.PENDING)

// How suspicious a listing is, in words — the score alone means nothing to a
// person reading the queue.
function riskOf(score) {
  const value = Number(score) || 0
  if (value >= 6) return { label: 'Високий ризик', tone: 'danger' }
  if (value >= 3) return { label: 'Середній ризик', tone: 'new' }
  return { label: 'Низький ризик', tone: 'muted' }
}

function Chip({ label, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      } ${className}`}
    >
      {label}
    </span>
  )
}

function Cover({ product }) {
  const cover = normalizeMedia(product.images, product.video)[0] || null
  return (
    <span className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-bg">
      {cover?.type === 'video' ? (
        <video src={cover.url} muted playsInline preload="metadata" className="h-full w-full object-cover" />
      ) : cover ? (
        <img
          src={cover.url}
          alt=""
          loading="lazy"
          style={{ backgroundColor: cover.avgColor || '#EFEDE8' }}
          className="h-full w-full object-cover"
        />
      ) : (
        <AdminIcon name="box" className="h-5 w-5 text-text-muted/50" />
      )}
    </span>
  )
}

export default function ModerationQueue() {
  const [rows, setRows] = useState([])
  const [log, setLog] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [tab, setTab] = useState('review')
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState('')
  const [busyId, setBusyId] = useState('')
  const [rejectingId, setRejectingId] = useState('')
  const [reason, setReason] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    Promise.all([fetchModerationQueue(), listModerationLog().catch(() => [])])
      .then(([queue, logRows]) => {
        setRows(Array.isArray(queue?.products) ? queue.products : [])
        setLog(Array.isArray(logRows) ? logRows : [])
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(reload, [reload])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  // Only what still waits for a decision — an approved listing is not a task.
  const awaiting = useMemo(() => rows.filter((row) => isAwaitingReview(row)), [rows])

  const counts = useMemo(() => {
    const base = { review: 0, pending: 0, all: awaiting.length }
    for (const row of awaiting) {
      const status = statusOf(row)
      if (status === MODERATION.PENDING_REVIEW) base.review += 1
      if (status === MODERATION.PENDING) base.pending += 1
    }
    return base
  }, [awaiting])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return awaiting
      .filter((row) => {
        if (tab === 'all') return true
        if (tab === 'review') return statusOf(row) === MODERATION.PENDING_REVIEW
        return statusOf(row) === MODERATION.PENDING
      })
      .filter((row) => {
        if (!q) return true
        return [row.name, row.description, row.sellerName, row.sellerEmail, row.sellerPhone, row.city]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      })
      .sort((a, b) => {
        const diff = (Number(b.moderationScore) || 0) - (Number(a.moderationScore) || 0)
        if (diff !== 0) return diff
        return String(b.submittedAt || b.createdAt || '').localeCompare(String(a.submittedAt || a.createdAt || ''))
      })
  }, [awaiting, tab, query])

  // The last decisions, so the owner can see what was already handled.
  const recentLog = useMemo(
    () => log.filter((entry) => entry.action !== 'auto_pending').slice(0, 6),
    [log],
  )

  async function decide(product, status, rejectionReason = '') {
    setBusyId(product.id)
    try {
      await decideListing(product, status, rejectionReason)
      setRejectingId('')
      setReason('')
      setOpenId('')
      setNotice(
        status === 'approved'
          ? `«${product.name}» схвалено — об’явлення з’явилося в каталозі.`
          : status === 'rejected'
            ? `«${product.name}» відхилено. Продавець побачить причину в кабінеті.`
            : `«${product.name}» повернуто в чергу.`,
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
        <span className="font-semibold text-text">Черга перевірки</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Черга перевірки
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Об’явлення, які автоматична перевірка не пропустила сама. Вона звіряє пошту, номер телефону,
            ім’я та текст на підозрілі ознаки — і чисте об’явлення публікує одразу. Усе сумнівне чекає тут
            на ваше рішення: покупці його не бачать, поки ви не схвалите.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${counts.all} ${plural(counts.all, 'об’явлення чекає', 'об’явлення чекають', 'об’явлень чекають')} рішення`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/moderation/products"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="box" className="h-4 w-4" />
            Перевірка товарів
          </Link>
          <Link
            to="/admin/blocks"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="shield" className="h-4 w-4" />
            Блок-лист
          </Link>
        </div>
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
            {TABS.map((item) => {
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
              placeholder="Пошук за назвою, продавцем, поштою…"
              className="w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
          </div>
        </div>
      </div>

      {/* Queue */}
      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : !shown.length ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <span
            className={`mx-auto grid h-12 w-12 place-items-center rounded-full ${
              query.trim() ? 'bg-bg text-text-muted' : 'bg-buy/10 text-buy'
            }`}
          >
            <AdminIcon
              paths={
                query.trim()
                  ? ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']
                  : ['M20 6 9 17l-5-5']
              }
              className="h-5 w-5"
            />
          </span>
          <p className="mt-4 font-serif text-lg font-bold text-text">
            {query.trim()
              ? 'Нічого не знайдено'
              : tab === 'all'
                ? 'Черга порожня'
                : 'У цій вкладці порожньо'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            {query.trim()
              ? `У черзі немає об’явлень за запитом «${query.trim()}». Спробуйте іншу назву, пошту чи продавця.`
              : tab === 'all'
                ? 'Усі об’явлення перевірено. Щойно автоматична перевірка знайде щось сумнівне в новому об’явленні, воно з’явиться тут.'
                : tab === 'review'
                  ? 'Автоматична перевірка нічого не позначила як сумнівне. Об’явлення, збережені без перевірки, лежать у вкладці «Без перевірки».'
                  : 'Немає об’явлень, збережених без перевірки. Ті, що автоматична перевірка позначила, лежать у вкладці «Автоперевірка».'}
          </p>
          {query.trim() ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-4 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              Скинути пошук
            </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3">
          {shown.map((product) => {
            const key = `${product.collection}-${product.id}`
            const risk = riskOf(product.moderationScore)
            const reasons = Array.isArray(product.reasons) ? product.reasons : []
            const busy = busyId === product.id
            const rejecting = rejectingId === product.id
            const open = openId === key

            return (
              <article key={key} className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:p-5">
                  <Cover product={product} />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Chip label={risk.label} tone={risk.tone} />
                      <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-text-muted">
                        {SECTION_LABEL[product.collection] || 'Каталог'}
                      </span>
                      {product.city && <span className="text-xs text-text-muted">{product.city}</span>}
                    </div>

                    <h2 className="mt-1.5 line-clamp-2 font-serif text-lg font-bold leading-snug text-text">
                      {product.name || 'Без назви'}
                    </h2>

                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                      <span className="font-serif text-base font-extrabold text-price">{money(product.price)}</span>
                      <span>Надіслано: {dateTime(product.submittedAt || product.createdAt)}</span>
                      <span>Бал підозрілості: {Number(product.moderationScore) || 0}</span>
                    </p>

                    <p className="mt-1 text-xs text-text-muted">
                      Продавець: <span className="font-semibold text-text">{product.sellerName || '—'}</span>
                      {product.sellerEmail ? ` · ${product.sellerEmail}` : ''}
                      {product.sellerPhone ? ` · ${product.sellerPhone}` : ''}
                    </p>

                    {/* What the automatic check found — the reason it is here */}
                    {reasons.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {reasons.map((item) => (
                          <li key={item}>
                            <Chip label={item} tone="new" className="whitespace-normal text-left leading-snug" />
                          </li>
                        ))}
                      </ul>
                    )}

                    <button
                      type="button"
                      onClick={() => setOpenId(open ? '' : key)}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary transition-colors hover:text-accent"
                    >
                      {open ? 'Згорнути' : 'Подивитися об’явлення'}
                      <AdminIcon
                        paths={open ? ['M18 15l-6-6-6 6'] : ['M6 9l6 6 6-6']}
                        className="h-3.5 w-3.5"
                      />
                    </button>
                  </div>

                  {/* Verdicts */}
                  <div className="flex shrink-0 flex-col gap-2 sm:w-48">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => decide(product, MODERATION.APPROVED)}
                      className="rounded-lg bg-buy px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
                    >
                      {busy ? 'Зберігаємо…' : 'Схвалити'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setRejectingId(rejecting ? '' : product.id)
                        setReason(product.rejectionReason || '')
                      }}
                      className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                    >
                      {rejecting ? 'Скасувати' : 'Відхилити'}
                    </button>
                    {product.sellerId && (
                      <Link
                        to={`/admin/sellers/${product.sellerId}`}
                        className="rounded-lg border border-line bg-surface px-4 py-2 text-center text-xs font-semibold text-text-muted transition hover:border-primary/40 hover:text-primary"
                      >
                        Картка продавця
                      </Link>
                    )}
                  </div>
                </div>

                {/* The listing as a buyer would read it */}
                {open && (
                  <div className="border-t border-line bg-bg/60 px-4 py-4 sm:px-5">
                    <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
                          Опис від продавця
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-text">
                          {product.description || 'Опис не заповнено.'}
                        </p>
                        {Array.isArray(product.specs) && product.specs.length > 0 && (
                          <ul className="mt-3 flex flex-wrap gap-1.5">
                            {product.specs.map((spec) => (
                              <li key={spec}>
                                <Chip label={spec} tone="muted" />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <dl className="space-y-1.5 rounded-xl border border-line bg-surface px-3 py-3 text-xs">
                        {[
                          ['Розділ', SECTION_LABEL[product.collection] || product.collection],
                          ['Ціна', money(product.price)],
                          ['Країна', product.country || '—'],
                          ['Місто', product.city || '—'],
                          ['Кількість', product.quantity ?? '—'],
                          ['Доставка', product.delivery || '—'],
                        ].map(([label, value]) => (
                          <div key={label} className="flex items-start justify-between gap-3">
                            <dt className="text-text-muted">{label}</dt>
                            <dd className="text-right font-semibold text-text">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                )}

                {/* Rejection reason — the seller reads this in their cabinet */}
                {rejecting && (
                  <div className="border-t border-line bg-bg/60 px-4 py-4 sm:px-5">
                    <label htmlFor={`reason-${product.id}`} className="mb-1.5 block text-sm font-semibold text-text">
                      Що виправити продавцеві
                    </label>
                    <textarea
                      id={`reason-${product.id}`}
                      rows={3}
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      placeholder="Наприклад: приберіть номер телефону з опису — контакти мають бути лише в чаті."
                      className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                    />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          decide(
                            product,
                            MODERATION.REJECTED,
                            reason.trim() || 'Об’явлення відхилено. Виправте опис і надішліть знову.',
                          )
                        }
                        className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition hover:bg-danger disabled:opacity-50"
                      >
                        Відхилити об’явлення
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
                      <span className="text-xs text-text-muted">Причину побачить продавець у кабінеті.</span>
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* Recent decisions */}
      {recentLog.length > 0 && (
        <section className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
          <h2 className="font-serif text-base font-bold text-text">Останні рішення</h2>
          <ul className="mt-3 divide-y divide-line">
            {recentLog.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-xs">
                <Chip
                  label={entry.action === 'approved' ? 'Схвалено' : 'Відхилено'}
                  tone={entry.action === 'approved' ? 'done' : 'danger'}
                />
                <span className="min-w-0 flex-1 truncate font-semibold text-text">
                  {entry.listingName || 'Об’явлення'}
                </span>
                <span className="text-text-muted">{dateTime(entry.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
