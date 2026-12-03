import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { clearHistory, getHistory, removeHistoryItem } from '../../services/historyApi.js'
import { useAuth } from '../../store/authStore.jsx'

// «Історія перегляду» — the products this visitor opened recently.
//
// Read straight from the account on the server, so the list is the same in every
// browser and survives a reload. Each row links back to the product page; a
// visitor can remove one entry or clear the whole list.

const money = (value) => `${Math.round(Number(value) || 0).toLocaleString('uk-UA')} ₴`

function viewedLabel(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const minutes = Math.round((Date.now() - date.getTime()) / 60000)
  if (minutes < 1) return 'щойно'
  if (minutes < 60) return `${minutes} хв тому`
  if (minutes < 60 * 24) return `${Math.round(minutes / 60)} год тому`
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })
}

export default function ViewHistoryPanel() {
  const { user } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [clearing, setClearing] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const rows = await getHistory()
      setItems(Array.isArray(rows) ? rows : [])
      setError('')
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити історію')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  async function onRemove(item) {
    setBusyId(item.productId)
    try {
      await removeHistoryItem(item.productId)
      setItems((prev) => prev.filter((row) => row.id !== item.id))
    } catch (err) {
      setError(err?.message || 'Не вдалося прибрати запис')
    } finally {
      setBusyId('')
    }
  }

  async function onClear() {
    setClearing(true)
    try {
      await clearHistory()
      setItems([])
    } catch (err) {
      setError(err?.message || 'Не вдалося очистити історію')
    } finally {
      setClearing(false)
    }
  }

  return (
    <div className="bg-surface rounded-2xl border border-black/10 shadow-lg shadow-primary/5 p-6 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-serif text-xl font-bold text-text">Історія перегляду</h2>
          <p className="mt-1 text-sm text-text-muted">
            Товари, які ви відкривали останнім часом. Список зберігається в акаунті — його
            видно з будь-якого пристрою.
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            disabled={clearing}
            className="self-start shrink-0 rounded-xl border border-black/10 bg-black/5 px-4 py-2 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-secondary/50 hover:text-secondary disabled:opacity-60"
          >
            {clearing ? 'Очищаємо…' : 'Очистити історію'}
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-secondary/30 bg-secondary/5 px-4 py-3 text-sm font-semibold text-secondary">
          {error}
        </p>
      )}

      {loading ? (
        <ul className="mt-5 space-y-3 animate-pulse">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-20 rounded-xl bg-bg" />
          ))}
        </ul>
      ) : items.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-black/15 bg-bg/50 px-5 py-10 text-center">
          <p className="font-sans text-sm font-semibold text-text">Тут поки порожньо</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            Відкрийте будь-який товар — і він з’явиться в історії, щоб повернутися до нього
            пізніше.
          </p>
          <Link
            to="/catalog"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-buy px-5 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark"
          >
            До каталогу
          </Link>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((item) => {
            const to = item.basePath && item.slug ? `${item.basePath}/${item.slug}` : '/catalog'
            return (
              <li
                key={item.id}
                className="flex items-center gap-3 rounded-xl border border-black/10 bg-bg/40 p-3 transition-colors duration-200 hover:border-primary/30"
              >
                <Link to={to} className="shrink-0">
                  <span className="grid h-16 w-16 place-items-center overflow-hidden rounded-lg border border-black/10 bg-surface">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name || 'Товар'}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="text-text-muted/60"
                        aria-hidden="true"
                      >
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 21" />
                      </svg>
                    )}
                  </span>
                </Link>

                <div className="min-w-0 flex-1">
                  <Link
                    to={to}
                    className="block truncate font-sans text-sm font-bold text-text transition-colors hover:text-primary"
                  >
                    {item.name || 'Товар'}
                  </Link>
                  <p className="mt-0.5 text-[12px] text-text-muted">
                    Переглянуто {viewedLabel(item.viewedAt)}
                  </p>
                </div>

                {Number(item.price) > 0 && (
                  <span className="shrink-0 font-sans text-sm font-extrabold text-price">
                    {money(item.price)}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => onRemove(item)}
                  disabled={busyId === item.productId}
                  aria-label={`Прибрати «${item.name}» з історії`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-black/10 text-text-muted transition-colors duration-200 hover:border-secondary/40 hover:text-secondary disabled:opacity-50"
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M18 6L6 18" />
                    <path d="M6 6l12 12" />
                  </svg>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
