import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { get, list, patch, remove, resetUserPassword, update } from '../../services/api.js'
import PresenceBadge from '../../components/ui/PresenceBadge.jsx'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import { formatDateTimeUk, relativeTimeUk } from '../../lib/format.js'
import { AdminIcon, TONE_CLASSES, dateOnly, dateTime, money, statusMeta } from './adminNav.js'
import { ordersOfUser, shortId, userStats } from './panels.js'
import BlockDialog from './BlockDialog.jsx'

// One buyer, opened: their contacts, their access to the site, their orders and
// a way to set a new password when they lose theirs. Blocking and the role are
// saved the moment they are switched — those are decisions, not drafts — while
// the contact fields wait for the Save button.

const inputClass =
  'w-full rounded-lg border border-line bg-bg/60 px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15'

function Card({ title, hint, action, children, className = '' }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface ${className}`}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold text-text">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{hint}</p> : null}
        </div>
        {action}
      </header>
      <div className="px-5 py-4">{children}</div>
    </section>
  )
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

function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-text-muted/10" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    </div>
  )
}

export default function UserDetail({ resource, id, spec, resources }) {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [profile, setProfile] = useState({ name: '', login: '', email: '', phone: '' })
  const [password, setPassword] = useState('')
  const [passwordRepeat, setPasswordRepeat] = useState('')
  const [passwordError, setPasswordError] = useState('')
  // The block dialog — the same one the order and the listing screens open.
  // `blockType` says which option it should preselect: the device button opens
  // it on «Пристрій», the general one on the account.
  const [blockOpen, setBlockOpen] = useState(false)
  const [blockType, setBlockType] = useState('')

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.all([
      get(resource, id),
      list('carts').catch(() => []),
      list('orders').catch(() => []),
    ])
      .then(([row, carts, ordersList]) => {
        if (!alive) return
        setUser(row || {})
        setProfile({
          name: row?.name || '',
          login: row?.login || '',
          email: row?.email || '',
          phone: row?.phone || '',
        })
        const merged = [...(Array.isArray(carts) ? carts : []), ...(Array.isArray(ordersList) ? ordersList : [])]
        setOrders(merged)
        setError('')
      })
      .catch((err) => alive && setError(String(err.message || err)))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [resource, id])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const userOrders = useMemo(() => ordersOfUser(orders, user), [orders, user])
  const stats = useMemo(() => userStats(userOrders), [userOrders])

  async function saveProfile() {
    if (!profile.name.trim()) {
      setNotice('Ім’я не може бути порожнім')
      return
    }
    if (profile.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(profile.email)) {
      setNotice('Перевірте адресу електронної пошти')
      return
    }
    setBusy(true)
    try {
      const updated = await update(resource, id, { ...user, ...profile })
      setUser((prev) => ({ ...prev, ...(updated || {}), ...profile }))
      setNotice('Дані покупця збережено')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function setRole(role) {
    if (!user || role === user.role) return
    if (role === 'admin' && !window.confirm('Надати цьому покупцю права адміністратора?')) return
    setBusy(true)
    try {
      const updated = await patch(resource, id, { role })
      setUser((prev) => ({ ...prev, ...(updated || {}), role }))
      setNotice(role === 'admin' ? 'Покупця зроблено адміністратором' : 'Роль змінено')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function toggleBlocked() {
    if (!user) return
    const next = !user.blocked
    if (next && !window.confirm('Заблокувати покупця? Він не зможе увійти на сайт.')) return
    setBusy(true)
    try {
      const updated = await patch(resource, id, { blocked: next })
      setUser((prev) => ({ ...prev, ...(updated || {}), blocked: next }))
      setNotice(next ? 'Покупця заблоковано' : 'Покупця розблоковано')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function changePassword() {
    setPasswordError('')
    if (password.length < 6) {
      setPasswordError('Пароль має містити щонайменше 6 символів')
      return
    }
    if (password !== passwordRepeat) {
      setPasswordError('Паролі не збігаються')
      return
    }
    setBusy(true)
    try {
      await resetUserPassword(id, password)
      setPassword('')
      setPasswordRepeat('')
      setNotice('Новий пароль встановлено — передайте його покупцю')
    } catch (err) {
      setPasswordError(String(err.message || err))
    }
    setBusy(false)
  }

  async function onDelete() {
    if (!window.confirm('Видалити акаунт покупця? Його замовлення залишаться в історії.')) return
    setBusy(true)
    try {
      await remove(resource, id)
      navigate(`/admin/${resource}`)
    } catch (err) {
      setNotice(String(err.message || err))
      setBusy(false)
    }
  }

  if (loading) return <Skeleton />

  if (error || !user) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="font-serif text-lg font-bold text-text">Покупця не знайдено</p>
        <p className="mt-1 text-sm text-text-muted">{error || 'Можливо, акаунт уже видалено.'}</p>
        <Link
          to={`/admin/${resource}`}
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          До списку покупців
        </Link>
      </div>
    )
  }

  const isAdmin = String(user.role || 'user') === 'admin'
  const ordersResource = resources?.carts ? 'carts' : 'orders'
  const orderSpec = resources?.[ordersResource] || null

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <Link to={`/admin/${resource}`} className="transition-colors hover:text-primary">
          {spec.label || 'Покупці'}
        </Link>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">{user.name || user.email || 'Акаунт'}</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <PresenceAvatar
            name={user.name || user.email}
            avatarUrl={user.avatarUrl}
            lastSeenAt={user.lastSeenAt}
            isOnline={user.isOnline}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
                {user.name || 'Без імені'}
              </h1>
              {user.blocked ? <Chip label="Заблокований" tone="danger" /> : <Chip label="Активний" tone="done" />}
              {isAdmin ? <Chip label="Адміністратор" tone="new" /> : null}
              <PresenceBadge lastSeenAt={user.lastSeenAt} isOnline={user.isOnline} size="md" />
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {user.email || '—'}
              {user.login ? ` · логін ${user.login}` : ''}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-muted">
              <span>Зареєстрований(а) {formatDateTimeUk(user.createdAt)}</span>
              <span className="text-text-muted/40">·</span>
              <PresenceLine lastSeenAt={user.lastSeenAt} isOnline={user.isOnline} />
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/admin/${resource}`}
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={['M19 12H5', 'M11 18l-6-6 6-6']} className="h-4 w-4" />
            До списку
          </Link>
          <button
            type="button"
            disabled={busy}
            onClick={onDelete}
            className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
          >
            Видалити
          </button>
        </div>
      </div>

      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      {user.blocked && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          Покупець заблокований — він не може увійти на сайт і не бачить свій кабінет. Розблокуйте його, коли
          питання буде вирішене.
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Contacts */}
          <Card
            title="Контакти покупця"
            hint="Покупець може змінити ці дані сам у своєму кабінеті."
            action={
              <button
                type="button"
                disabled={busy}
                onClick={saveProfile}
                className="rounded-lg bg-buy px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                Зберегти
              </button>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Ім’я</span>
                <input
                  className={inputClass}
                  value={profile.name}
                  onChange={(event) => setProfile((prev) => ({ ...prev, name: event.target.value }))}
                  placeholder="Ім’я покупця"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Логін</span>
                <input
                  className={inputClass}
                  value={profile.login}
                  onChange={(event) => setProfile((prev) => ({ ...prev, login: event.target.value }))}
                  placeholder="verhoglyaq"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Електронна пошта</span>
                <input
                  className={inputClass}
                  value={profile.email}
                  onChange={(event) => setProfile((prev) => ({ ...prev, email: event.target.value }))}
                  placeholder="name@example.com"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Телефон</span>
                <input
                  className={inputClass}
                  value={profile.phone}
                  onChange={(event) => setProfile((prev) => ({ ...prev, phone: event.target.value }))}
                  placeholder="+380…"
                />
              </label>
            </div>
          </Card>

          {/* Orders */}
          <Card
            title="Історія замовлень"
            hint={
              stats.count
                ? `${stats.count} ${stats.count === 1 ? 'замовлення' : 'замовлень'} · на суму ${money(stats.spent)}`
                : 'Покупець ще нічого не замовляв'
            }
          >
            {userOrders.length ? (
              <div className="-mx-5 -my-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-bg/60">
                    <tr className="text-[11px] uppercase tracking-[0.1em] text-text-muted">
                      <th className="px-5 py-2.5 font-semibold">Замовлення</th>
                      <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Дата</th>
                      <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Сума</th>
                      <th className="px-5 py-2.5 font-semibold">Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {userOrders.map((order) => {
                      const status = statusMeta(orderSpec, order.status)
                      return (
                        <tr key={order.id} className="border-t border-line/70 transition-colors hover:bg-bg/60">
                          <td className="px-5 py-3">
                            <Link
                              to={`/admin/${ordersResource}/${order.id}`}
                              className="font-semibold text-text transition-colors hover:text-primary"
                            >
                              №{shortId(order.id)}
                            </Link>
                            <p className="max-w-[16rem] truncate text-xs text-text-muted">
                              {order.itemsSummary || '—'}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 text-text-muted">
                            {dateOnly(order.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 font-semibold tabular-nums text-text">
                            {money(order.total)}
                          </td>
                          <td className="px-5 py-3">
                            {status ? <Chip label={status.label} tone={status.tone} /> : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-text-muted">
                Щойно покупець оформить замовлення, воно з’явиться тут.
              </p>
            )}
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          <Card title="Доступ до сайту" hint="Роль і блокування зберігаються одразу.">
            <div className="space-y-4">
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Роль</span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'user', label: 'Покупець' },
                    { value: 'seller', label: 'Продавець' },
                    { value: 'admin', label: 'Адмін' },
                  ].map((option) => {
                    const active = String(user.role || 'user') === option.value
                    return (
                      <button
                        key={option.value}
                        type="button"
                        disabled={busy}
                        onClick={() => setRole(option.value)}
                        aria-pressed={active}
                        className={`rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                          active
                            ? 'border-primary bg-primary text-white shadow-sm shadow-primary/25'
                            : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                        }`}
                      >
                        {option.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Блокування</span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={toggleBlocked}
                  className={`w-full rounded-lg border px-3 py-2 text-sm font-semibold transition disabled:opacity-60 ${
                    user.blocked
                      ? 'border-buy/30 bg-buy/10 text-buy hover:bg-buy/15'
                      : 'border-danger/30 bg-danger/10 text-danger hover:bg-danger/15'
                  }`}
                >
                  {user.blocked ? 'Розблокувати покупця' : 'Заблокувати покупця'}
                </button>
                <p className="mt-2 text-xs leading-relaxed text-text-muted">
                  Заблокований покупець не може увійти на сайт. Його замовлення залишаються в історії.
                </p>

                {/* The switch above closes ONE account. This button closes the
                    person: their e-mail, their phone number, their device or
                    their address — so a new account does not let them back in. */}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setBlockType('')
                    setBlockOpen(true)
                  }}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-60"
                >
                  <AdminIcon name="lock" className="h-4 w-4" />
                  Заблокувати за поштою, телефоном чи пристроєм
                </button>
                <p className="mt-2 text-xs leading-relaxed text-text-muted">
                  Діє навіть якщо людина створить новий акаунт. Керувати списком — у розділі{' '}
                  <Link to="/admin/blocks" className="font-semibold text-primary hover:text-accent">
                    «Блок-лист»
                  </Link>
                  .
                </p>
              </div>
            </div>
          </Card>

          <Card
            title="Пристрій і браузер"
            hint="Звідки покупець заходить на сайт. Оновлюється при кожному вході й під час роботи на сайті."
          >
            <dl className="space-y-2 text-sm">
              <div className="flex items-start justify-between gap-3">
                <dt className="shrink-0 text-text-muted">Пристрій</dt>
                <dd className="text-right font-semibold text-text">
                  {user.device || 'Ще не визначено'}
                </dd>
              </div>
              {user.lastIp ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-text-muted">Адреса</dt>
                  <dd className="font-mono text-xs text-text">{user.lastIp}</dd>
                </div>
              ) : null}
              {user.userAgent ? (
                <div className="border-t border-line pt-2">
                  <dt className="text-text-muted">Браузер повідомляє про себе</dt>
                  <dd className="mt-1 break-all font-mono text-[11px] leading-relaxed text-text-muted">
                    {user.userAgent}
                  </dd>
                </div>
              ) : null}
            </dl>

            {user.deviceKey ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setBlockType('device')
                  setBlockOpen(true)
                }}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-60"
              >
                <AdminIcon name="lock" className="h-4 w-4" />
                Заблокувати цей пристрій
              </button>
            ) : (
              <p className="mt-3 rounded-lg border border-line bg-bg/60 px-3 py-2 text-xs leading-relaxed text-text-muted">
                Пристрій з’явиться тут після наступного входу покупця на сайт.
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-text-muted">
              Блокування пристрою закриває доступ саме цьому браузеру — інші люди з таким самим
              браузером заходять як звичайно.
            </p>
          </Card>

          <Card title="Новий пароль" hint="Скористайтеся, якщо покупець забув пароль. Старий пароль прочитати неможливо.">
            <div className="space-y-3">
              <input
                type="password"
                className={inputClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Новий пароль (мін. 6 символів)"
                autoComplete="new-password"
              />
              <input
                type="password"
                className={inputClass}
                value={passwordRepeat}
                onChange={(event) => setPasswordRepeat(event.target.value)}
                placeholder="Повторіть пароль"
                autoComplete="new-password"
              />
              {passwordError ? <p className="text-xs font-semibold text-danger">{passwordError}</p> : null}
              <button
                type="button"
                disabled={busy || !password}
                onClick={changePassword}
                className="w-full rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                Встановити пароль
              </button>
            </div>
          </Card>

          <Card title="Акаунт" hint="Коли покупець зареєструвався і чи він зараз на сайті.">
            <dl className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Реєстрація</dt>
                <dd className="text-text">{formatDateTimeUk(user.createdAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Зараз</dt>
                <dd>
                  <PresenceBadge lastSeenAt={user.lastSeenAt} isOnline={user.isOnline} />
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Останній раз на сайті</dt>
                <dd className="text-right text-text">
                  {user.lastSeenAt ? (
                    <>
                      {formatDateTimeUk(user.lastSeenAt)}
                      <span className="block text-xs text-text-muted">{relativeTimeUk(user.lastSeenAt)}</span>
                    </>
                  ) : (
                    '—'
                  )}
                </dd>
              </div>
              {user.lastSeenPath ? (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-text-muted">Сторінка</dt>
                  <dd className="max-w-[10rem] truncate text-right font-mono text-xs text-text-muted">
                    {user.lastSeenPath}
                  </dd>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Останній вхід</dt>
                <dd className="text-text">{dateTime(user.lastLoginAt)}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Замовлень</dt>
                <dd className="font-semibold tabular-nums text-text">{stats.count}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Куплено на</dt>
                <dd className="font-semibold tabular-nums text-text">{money(stats.spent)}</dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      {/* One dialog, opened from the «Доступ до сайту» card. It writes a row in
          the blocklist, which the server checks at every door. */}
      <BlockDialog
        open={blockOpen}
        defaultType={blockType}
        person={{
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          deviceKey: user.deviceKey,
          device: user.device,
          ip: user.lastIp,
        }}
        onClose={() => setBlockOpen(false)}
        onBlocked={(_block, message) => setNotice(message)}
      />
    </div>
  )
}
