import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list, remove } from '../../services/api.js'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import { AdminIcon, dateTime, plural } from './adminNav.js'
import { PRODUCT_SECTIONS } from './panels.js'

// «Чати покупців» — the owner's window into every buyer ↔ seller conversation.
//
// The chat lives entirely on the site: the server masks Telegram links, external
// URLs, @handles, phone numbers and messenger names before a message is stored
// (src/lib/messageFilter.js). This screen shows the stored text as it is, marks
// the messages the filter had to clean, and lets the owner delete a message that
// breaks the rules. The owner reads — writing is reserved for the two sides of
// the deal, so nobody can be impersonated from the panel.

const roleLabel = (role) => (role === 'seller' ? 'Продавець' : 'Покупець')

/** "14:07" for today, "16.11" for anything older — the list stays narrow. */
function shortWhen(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const today = new Date()
  const sameDay =
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  return sameDay
    ? date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' })
}

function Avatar({ name, tone = 'buyer' }) {
  const initials = String(name || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase()

  return (
    <span
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[11px] font-bold ${
        tone === 'seller' ? 'bg-primary/12 text-primary' : 'bg-secondary/12 text-secondary'
      }`}
    >
      {initials}
    </span>
  )
}

export default function ChatViewer() {
  const [conversations, setConversations] = useState([])
  const [messages, setMessages] = useState([])
  const [sellers, setSellers] = useState([])
  const [users, setUsers] = useState([])
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [query, setQuery] = useState('')
  const [onlyBlocked, setOnlyBlocked] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [busyId, setBusyId] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    // A listing can live in any catalog section, so every one of them is read —
    // otherwise the thread header would say «Товар» for anything beyond boxes.
    Promise.all([
      list('conversations').catch(() => []),
      list('messages').catch(() => []),
      list('sellers').catch(() => []),
      list('users').catch(() => []),
      ...PRODUCT_SECTIONS.map(({ collection }) => list(collection).catch(() => [])),
    ])
      .then(([conversationRows, messageRows, sellerRows, userRows, ...productRows]) => {
        setConversations(Array.isArray(conversationRows) ? conversationRows : [])
        setMessages(Array.isArray(messageRows) ? messageRows : [])
        setSellers(Array.isArray(sellerRows) ? sellerRows : [])
        setUsers(Array.isArray(userRows) ? userRows : [])
        setProducts(
          PRODUCT_SECTIONS.flatMap(({ collection, basePath }, index) =>
            (Array.isArray(productRows[index]) ? productRows[index] : []).map((item) => ({
              ...item,
              collection,
              basePath,
            }))
          )
        )
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(reload, [reload])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const sellerById = useMemo(() => {
    const map = new Map()
    for (const seller of sellers) map.set(String(seller.id), seller)
    return map
  }, [sellers])

  const userById = useMemo(() => {
    const map = new Map()
    for (const user of users) map.set(String(user.id), user)
    return map
  }, [users])

  const productById = useMemo(() => {
    const map = new Map()
    for (const product of products) map.set(String(product.id), product)
    return map
  }, [products])

  // Messages grouped by thread once, so the list can show previews and counts
  // without re-filtering the whole collection per row.
  const messagesByConversation = useMemo(() => {
    const map = new Map()
    for (const message of messages) {
      const id = String(message.conversationId || '')
      if (!map.has(id)) map.set(id, [])
      map.get(id).push(message)
    }
    for (const list of map.values()) {
      list.sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')))
    }
    return map
  }, [messages])

  const rows = useMemo(() => {
    return conversations
      .map((conversation) => {
        const seller = sellerById.get(String(conversation.sellerId))
        const thread = messagesByConversation.get(String(conversation.id)) || []
        const blocked = thread.filter((message) => message.blocked).length
        return {
          ...conversation,
          sellerName: seller?.name || 'Магазин',
          sellerSlug: seller?.slug || '',
          messageCount: thread.length,
          blockedCount: blocked,
          lastAt: conversation.lastMessageAt || thread[thread.length - 1]?.createdAt || conversation.createdAt,
        }
      })
      .sort((a, b) => String(b.lastAt || '').localeCompare(String(a.lastAt || '')))
  }, [conversations, sellerById, messagesByConversation])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return rows
      .filter((row) => (onlyBlocked ? row.blockedCount > 0 : true))
      .filter((row) => {
        if (!q) return true
        return [row.buyerName, row.sellerName, row.lastMessageText]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      })
  }, [rows, query, onlyBlocked])

  // The first thread opens by itself, so the screen is never an empty right half.
  useEffect(() => {
    if (loading) return
    if (selectedId && shown.some((row) => String(row.id) === selectedId)) return
    setSelectedId(shown.length ? String(shown[0].id) : '')
  }, [loading, shown, selectedId])

  const selected = useMemo(
    () => rows.find((row) => String(row.id) === selectedId) || null,
    [rows, selectedId],
  )

  const thread = useMemo(
    () => (selected ? messagesByConversation.get(String(selected.id)) || [] : []),
    [selected, messagesByConversation],
  )

  const product = selected?.productId ? productById.get(String(selected.productId)) : null
  const selectedBuyer = selected ? userById.get(String(selected.buyerId)) || null : null
  const selectedSeller = selected ? sellerById.get(String(selected.sellerId)) || null : null

  const totals = useMemo(() => {
    const blocked = messages.filter((message) => message.blocked).length
    return { threads: conversations.length, messages: messages.length, blocked }
  }, [conversations, messages])

  async function deleteMessage(message) {
    if (!window.confirm('Видалити це повідомлення з чату? Його більше не побачать ні покупець, ні продавець.')) return
    setBusyId(message.id)
    try {
      await remove('messages', message.id)
      setNotice('Повідомлення видалено')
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
        <span className="font-semibold text-text">Чати покупців</span>
      </nav>

      {/* Heading */}
      <div className="min-w-0">
        <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
          Чати покупців і продавців
        </h1>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-text-muted">
          Повний текст кожного діалогу. Посилання, телефони, нікнейми та назви месенджерів фільтр замінює
          на «•••» ще до збереження — такі повідомлення позначені червоним. Ви читаєте листування, але не
          можете писати від імені покупця чи продавця.
        </p>
        <p className="mt-2 text-xs text-text-muted">
          {loading
            ? 'Завантаження…'
            : `${totals.threads} ${plural(totals.threads, 'діалог', 'діалоги', 'діалогів')} · ${totals.messages} ${plural(
                totals.messages,
                'повідомлення',
                'повідомлення',
                'повідомлень',
              )} · ${totals.blocked} ${plural(totals.blocked, 'заблоковане', 'заблоковані', 'заблокованих')} фільтром`}
        </p>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="h-96 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      ) : !rows.length ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-text-muted/8 text-text-muted">
            <AdminIcon name="chat" className="h-5 w-5" />
          </span>
          <p className="mt-4 font-serif text-lg font-bold text-text">Листування ще немає</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            Щойно покупець напише продавцю зі сторінки товару чи магазину, діалог з’явиться тут.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          {/* Thread list */}
          <section
            className={`overflow-hidden rounded-2xl border border-line bg-surface ${
              selected ? 'hidden lg:block' : ''
            }`}
          >
            <div className="space-y-2 border-b border-line p-3">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
                  <AdminIcon paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']} className="h-4 w-4" />
                </span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Пошук за покупцем або магазином…"
                  className="w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
                />
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text-muted">
                <input
                  type="checkbox"
                  checked={onlyBlocked}
                  onChange={(event) => setOnlyBlocked(event.target.checked)}
                  className="h-4 w-4 cursor-pointer rounded border-line accent-primary"
                />
                Лише діалоги з заблокованими повідомленнями
              </label>
            </div>

            <ul className="max-h-[32rem] divide-y divide-line/70 overflow-y-auto">
              {shown.map((row) => {
                const active = String(row.id) === selectedId
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(String(row.id))}
                      className={`flex w-full items-start gap-3 px-3 py-3 text-left transition-colors ${
                        active ? 'bg-primary/8' : 'hover:bg-bg/70'
                      }`}
                    >
                      <PresenceAvatar
                        name={row.buyerName}
                        avatarUrl={userById.get(String(row.buyerId))?.avatarUrl}
                        lastSeenAt={userById.get(String(row.buyerId))?.lastSeenAt}
                        size="xs"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-text">
                            {row.buyerName || 'Покупець'}
                          </span>
                          <span className="shrink-0 text-[10px] text-text-muted">
                            {shortWhen(row.lastAt)}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-text-muted">
                          {row.sellerName}
                        </span>
                        <PresenceLine
                          lastSeenAt={userById.get(String(row.buyerId))?.lastSeenAt}
                          className="mt-0.5 text-[10px]"
                        />
                        <span className="mt-1 block truncate text-xs text-text-muted/90">
                          {row.lastMessageText || 'Повідомлень ще немає'}
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-text-muted/70">
                            {row.messageCount} {plural(row.messageCount, 'повідомлення', 'повідомлення', 'повідомлень')}
                          </span>
                          {row.blockedCount > 0 && (
                            <span className="rounded-full border border-danger/30 bg-danger/10 px-1.5 py-0.5 text-[10px] font-bold text-danger">
                              {row.blockedCount} заблоковано
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
              {!shown.length && (
                <li className="px-4 py-8 text-center text-sm text-text-muted">Нічого не знайдено</li>
              )}
            </ul>
          </section>

          {/* Thread */}
          <section className={`overflow-hidden rounded-2xl border border-line bg-surface ${selected ? '' : 'hidden lg:block'}`}>
            {!selected ? (
              <div className="grid h-full place-items-center px-6 py-16 text-center">
                <div>
                  <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-text-muted/8 text-text-muted">
                    <AdminIcon name="chat" className="h-5 w-5" />
                  </span>
                  <p className="mt-3 text-sm text-text-muted">Оберіть діалог зі списку</p>
                </div>
              </div>
            ) : (
              <>
                <header className="border-b border-line px-4 py-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedId('')}
                      aria-label="До списку діалогів"
                      className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-text-muted transition hover:border-primary/40 hover:text-primary lg:hidden"
                    >
                      <AdminIcon paths={['M15 18l-6-6 6-6']} className="h-4 w-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <span className="flex min-w-0 items-center gap-2">
                          <PresenceAvatar
                            name={selected.buyerName || selectedBuyer?.name}
                            avatarUrl={selectedBuyer?.avatarUrl}
                            lastSeenAt={selectedBuyer?.lastSeenAt}
                            size="xs"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-serif text-base font-bold text-text">
                              {selected.buyerName || 'Покупець'}
                            </span>
                            <PresenceLine
                              lastSeenAt={selectedBuyer?.lastSeenAt}
                              className="text-[11px]"
                            />
                          </span>
                        </span>

                        <span className="text-text-muted/50">↔</span>

                        <span className="flex min-w-0 items-center gap-2">
                          <PresenceAvatar
                            name={selected.sellerName}
                            avatarUrl={selectedSeller?.avatarUrl}
                            lastSeenAt={selectedSeller?.lastSeenAt}
                            size="xs"
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-serif text-base font-bold text-text">
                              {selected.sellerName}
                            </span>
                            <PresenceLine
                              lastSeenAt={selectedSeller?.lastSeenAt}
                              className="text-[11px]"
                            />
                          </span>
                        </span>
                      </div>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
                        <span>Створено: {dateTime(selected.createdAt)}</span>
                        {selected.sellerSlug && (
                          <a
                            href={`/seller/${selected.sellerSlug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary transition-colors hover:text-accent"
                          >
                            Сторінка магазину
                            <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3 w-3" />
                          </a>
                        )}
                        {product && (
                          <a
                            href={`${product.basePath || '/catalog'}/${product.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary transition-colors hover:text-accent"
                          >
                            Товар: {product.name}
                            <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3 w-3" />
                          </a>
                        )}
                      </p>
                    </div>
                  </div>
                </header>

                <div className="max-h-[30rem] space-y-3 overflow-y-auto bg-bg/40 px-4 py-4">
                  {!thread.length ? (
                    <p className="py-10 text-center text-sm text-text-muted">
                      У цьому діалозі ще немає повідомлень.
                    </p>
                  ) : (
                    thread.map((message) => {
                      const fromSeller = message.senderRole === 'seller'
                      return (
                        <div
                          key={message.id}
                          className={`group flex gap-2 ${fromSeller ? 'justify-end' : 'justify-start'}`}
                        >
                          {!fromSeller && <Avatar name={message.senderName} />}
                          <div className={`max-w-[80%] ${fromSeller ? 'text-right' : ''}`}>
                            <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold text-text-muted">
                              <span className={fromSeller ? 'order-2' : ''}>
                                {message.senderName || roleLabel(message.senderRole)}
                              </span>
                              <span className="font-normal text-text-muted/70">
                                {roleLabel(message.senderRole)} · {dateTime(message.createdAt)}
                              </span>
                            </p>
                            <div
                              className={`inline-block rounded-2xl border px-3.5 py-2 text-left text-sm leading-relaxed ${
                                message.blocked
                                  ? 'border-danger/30 bg-danger/10 text-danger'
                                  : fromSeller
                                    ? 'border-primary/20 bg-primary/10 text-text'
                                    : 'border-line bg-surface text-text'
                              }`}
                            >
                              <p className="whitespace-pre-line break-words">{message.text}</p>
                              {message.blocked && (
                                <p className="mt-1.5 border-t border-danger/30 pt-1.5 text-[11px] font-semibold text-danger">
                                  {message.blockedReason || 'Фільтр прибрав посилання або контакт'}
                                </p>
                              )}
                            </div>
                            <div className={`mt-1 ${fromSeller ? 'text-right' : ''}`}>
                              <button
                                type="button"
                                disabled={busyId === message.id}
                                onClick={() => deleteMessage(message)}
                                className="text-[11px] font-semibold text-text-muted/60 opacity-0 transition hover:text-danger focus:opacity-100 group-hover:opacity-100 disabled:opacity-40"
                              >
                                Видалити
                              </button>
                            </div>
                          </div>
                          {fromSeller && <Avatar name={message.senderName} tone="seller" />}
                        </div>
                      )
                    })
                  )}
                </div>

                <footer className="border-t border-line bg-surface px-4 py-3">
                  <p className="flex items-start gap-2 text-xs leading-relaxed text-text-muted">
                    <AdminIcon name="shield" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    Ви бачите повний текст листування. Написати від імені покупця чи продавця з панелі
                    неможливо — відповідають лише самі сторони.
                  </p>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
