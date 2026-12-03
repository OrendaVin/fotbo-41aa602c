import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { get, patch, remove } from '../../services/api.js'
import { AdminIcon, TONE_CLASSES, dateTime, money } from './adminNav.js'
import { orderItems, orderSteps, orderTotals, shortId, statusOptions, stopStatuses } from './panels.js'
import BlockDialog from './BlockDialog.jsx'

// One order, opened: who bought, what exactly, how much, and where the order
// stands. The status is changed with one click on the step it reached — the
// owner never has to remember the order of the statuses — and the internal note
// is a place for what the buyer must not see.
//
// Rendered by ResourceForm for the orders collection, so the panel keeps one
// route (/admin/carts/:id) for both the generic form and this screen.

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
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface lg:col-span-2" />
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    </div>
  )
}

export default function OrderDetail({ resource, id, spec }) {
  const navigate = useNavigate()
  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [contact, setContact] = useState({ userName: '', phone: '', userEmail: '', comment: '' })
  // The block dialog — the buyer of this order, closed by e-mail, phone or IP.
  const [blockOpen, setBlockOpen] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    get(resource, id)
      .then((row) => {
        if (!alive) return
        setOrder(row || {})
        setNote(row?.adminNote || '')
        setContact({
          userName: row?.userName || '',
          phone: row?.phone || '',
          userEmail: row?.userEmail || '',
          comment: row?.comment || '',
        })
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

  const steps = useMemo(() => orderSteps(spec), [spec])
  const stops = useMemo(() => stopStatuses(spec), [spec])
  const allStatuses = useMemo(() => statusOptions(spec), [spec])
  const items = useMemo(() => orderItems(order), [order])
  const totals = useMemo(() => orderTotals(order), [order])

  const currentStatus = allStatuses.find((status) => status.value === String(order?.status || '')) || null
  const currentIndex = steps.findIndex((status) => status.value === String(order?.status || ''))

  async function changeStatus(value) {
    if (!order || value === String(order.status || '')) return
    setBusy(true)
    try {
      const updated = await patch(resource, id, { status: value, updatedAt: new Date().toISOString() })
      setOrder((prev) => ({ ...prev, ...(updated || {}), status: value }))
      const label = allStatuses.find((status) => status.value === value)?.label || value
      setNotice(`Статус змінено: ${label}`)
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function saveNote() {
    setBusy(true)
    try {
      await patch(resource, id, { adminNote: note })
      setOrder((prev) => ({ ...prev, adminNote: note }))
      setNotice('Нотатку збережено')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function saveContact() {
    setBusy(true)
    try {
      const updated = await patch(resource, id, contact)
      setOrder((prev) => ({ ...prev, ...(updated || {}), ...contact }))
      setNotice('Дані покупця оновлено')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function onDelete() {
    if (!window.confirm('Видалити це замовлення? Цю дію не можна скасувати.')) return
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

  if (error || !order) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="font-serif text-lg font-bold text-text">Замовлення не знайдено</p>
        <p className="mt-1 text-sm text-text-muted">{error || 'Можливо, його вже видалено.'}</p>
        <Link
          to={`/admin/${resource}`}
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          До списку замовлень
        </Link>
      </div>
    )
  }

  const phoneDigits = String(order.phone || '').replace(/[^\d+]/g, '')

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <Link to={`/admin/${resource}`} className="transition-colors hover:text-primary">
          {spec.label || 'Замовлення'}
        </Link>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">№{shortId(order.id)}</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
              Замовлення №{shortId(order.id)}
            </h1>
            {currentStatus ? <Chip label={currentStatus.label} tone={currentStatus.tone} /> : null}
          </div>
          <p className="mt-1.5 text-sm text-text-muted">
            Оформлене {dateTime(order.createdAt)}
            {order.updatedAt && order.updatedAt !== order.createdAt
              ? ` · оновлене ${dateTime(order.updatedAt)}`
              : ''}
          </p>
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

      {/* The buyer pressed «Я оплатив(ла)» on the payment page. This is a claim,
          not a confirmation — the owner still has to check the bank. */}
      {order.paidRequestedAt ? (
        <p className="rounded-xl border border-buy/30 bg-buy/5 px-4 py-3 text-sm font-medium text-buy">
          Покупець підтвердив переказ {dateTime(order.paidRequestedAt)} — перевірте надходження на картку
          та переведіть замовлення в статус «Підтверджене».
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Status stepper */}
          <Card
            title="Статус замовлення"
            hint="Натисніть на крок, якого замовлення дійшло. Покупець бачить цей статус у своєму кабінеті."
          >
            <ol className="flex flex-wrap items-center gap-2">
              {steps.map((status, index) => {
                const done = currentIndex >= 0 && index <= currentIndex
                const active = status.value === String(order.status || '')
                return (
                  <li key={status.value} className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => changeStatus(status.value)}
                      aria-current={active ? 'step' : undefined}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-all active:scale-[0.99] disabled:opacity-60 ${
                        active
                          ? 'border-primary bg-primary text-white shadow-sm shadow-primary/25'
                          : done
                            ? 'border-buy/30 bg-buy/10 text-buy hover:border-buy/50'
                            : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold ${
                          active
                            ? 'bg-white/20 text-white'
                            : done
                              ? 'bg-buy/15 text-buy'
                              : 'bg-text-muted/10 text-text-muted'
                        }`}
                      >
                        {done && !active ? '✓' : index + 1}
                      </span>
                      {status.label}
                    </button>
                    {index < steps.length - 1 ? (
                      <span className="hidden text-text-muted/40 sm:inline">→</span>
                    ) : null}
                  </li>
                )
              })}
            </ol>

            {stops.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
                <span className="text-xs text-text-muted">Закрити замовлення:</span>
                {stops.map((status) => (
                  <button
                    key={status.value}
                    type="button"
                    disabled={busy}
                    onClick={() => changeStatus(status.value)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                      status.value === String(order.status || '')
                        ? 'border-danger/40 bg-danger/15 text-danger'
                        : 'border-danger/30 bg-danger/10 text-danger hover:bg-danger/15'
                    }`}
                  >
                    {status.label}
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Items */}
          <Card
            title="Склад замовлення"
            hint={
              items.length
                ? `${totals.lines} ${totals.lines === 1 ? 'позиція' : 'позиції'} · ${totals.units} шт.`
                : 'Позиції не збережені в замовленні'
            }
          >
            {items.length ? (
              <div className="-mx-5 -my-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-bg/60">
                    <tr className="text-[11px] uppercase tracking-[0.1em] text-text-muted">
                      <th className="px-5 py-2.5 font-semibold">Товар</th>
                      <th className="whitespace-nowrap px-3 py-2.5 font-semibold">Ціна</th>
                      <th className="whitespace-nowrap px-3 py-2.5 font-semibold">К-сть</th>
                      <th className="whitespace-nowrap px-5 py-2.5 text-right font-semibold">Сума</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.key} className="border-t border-line/70">
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg">
                              {item.image ? (
                                <img src={item.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                              ) : (
                                <AdminIcon name="box" className="h-4 w-4 text-text-muted/50" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block max-w-[18rem] truncate font-semibold text-text">
                                {item.title}
                              </span>
                              {item.kind ? (
                                <span className="text-xs text-text-muted">
                                  {item.kind === 'pallet' ? 'Палета' : 'Бокс'}
                                </span>
                              ) : null}
                            </span>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 tabular-nums text-text-muted">
                          {money(item.price)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 tabular-nums text-text">{item.qty}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-text">
                          {money(item.sum)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-line bg-bg/40 text-sm">
                    <tr>
                      <td colSpan={3} className="px-5 py-2 text-right text-text-muted">
                        Товари
                      </td>
                      <td className="whitespace-nowrap px-5 py-2 text-right tabular-nums text-text">
                        {money(totals.subtotal)}
                      </td>
                    </tr>
                    {totals.delivery > 0 && (
                      <tr>
                        <td colSpan={3} className="px-5 py-2 text-right text-text-muted">
                          Доставка
                        </td>
                        <td className="whitespace-nowrap px-5 py-2 text-right tabular-nums text-text">
                          {money(totals.delivery)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td colSpan={3} className="px-5 py-3 text-right font-semibold text-text">
                        Разом
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-serif text-lg font-extrabold tabular-nums text-text">
                        {money(totals.total)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <p className="text-sm leading-relaxed text-text-muted">
                {order.itemsSummary || 'Покупець не залишив складу замовлення.'}
              </p>
            )}
          </Card>

          {/* Delivery & payment — exactly what the buyer chose on the invoice */}
          <Card
            title="Доставка та оплата"
            hint="Те, що покупець обрав у покладній. За цими даними відправляєте посилку."
          >
            <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold text-text-muted">Спосіб доставки</dt>
                <dd className="mt-0.5 font-semibold text-text">
                  {order.deliveryLabel || 'Не вказано'}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-text-muted">Вартість доставки</dt>
                <dd className="mt-0.5 font-semibold tabular-nums text-text">
                  {Number(order.deliveryPrice) > 0 ? money(order.deliveryPrice) : 'Безкоштовно'}
                </dd>
              </div>
              {order.wholesale ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-text-muted">Оптова закупівля</dt>
                  <dd className="mt-0.5 font-semibold text-primary">
                    {order.wholesaleQty
                      ? `${order.wholesaleQty} шт. — ціну перерахувати вручну`
                      : 'Ціну перерахувати вручну'}
                  </dd>
                </div>
              ) : null}
              {Number(order.pallets) >= 2 ? (
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold text-text-muted">Палети</dt>
                  <dd className="mt-0.5 text-text">
                    {order.pallets} — доставка безкоштовна за умовою «від 2 палет»
                  </dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs font-semibold text-text-muted">Місто</dt>
                <dd className="mt-0.5 text-text">{order.city || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-text-muted">Відділення / адреса</dt>
                <dd className="mt-0.5 text-text">{order.branch || '—'}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-text-muted">Спосіб оплати</dt>
                <dd className="mt-0.5 font-semibold text-text">{order.paymentLabel || 'Не вказано'}</dd>
              </div>
              {order.companyName || order.taxId ? (
                <div>
                  <dt className="text-xs font-semibold text-text-muted">Реквізити для рахунку</dt>
                  <dd className="mt-0.5 text-text">
                    {order.companyName || '—'}
                    {order.taxId ? ` · ЄДРПОУ ${order.taxId}` : ''}
                  </dd>
                </div>
              ) : null}
            </dl>
          </Card>

          {/* Buyer */}
          <Card
            title="Покупець"
            hint="Дані, які покупець вказав при оформленні. Ви можете їх виправити."
            action={
              <button
                type="button"
                disabled={busy}
                onClick={saveContact}
                className="rounded-lg bg-buy px-3.5 py-2 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                Зберегти дані
              </button>
            }
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Ім’я</span>
                <input
                  className={inputClass}
                  value={contact.userName}
                  onChange={(event) => setContact((prev) => ({ ...prev, userName: event.target.value }))}
                  placeholder="Ім’я покупця"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Телефон</span>
                <input
                  className={inputClass}
                  value={contact.phone}
                  onChange={(event) => setContact((prev) => ({ ...prev, phone: event.target.value }))}
                  placeholder="+380…"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Електронна пошта</span>
                <input
                  className={inputClass}
                  value={contact.userEmail}
                  onChange={(event) => setContact((prev) => ({ ...prev, userEmail: event.target.value }))}
                  placeholder="name@example.com"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Логін акаунта</span>
                <input className={`${inputClass} opacity-70`} value={order.userLogin || '—'} readOnly />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-semibold text-text-muted">Коментар покупця</span>
                <textarea
                  className={inputClass}
                  rows={2}
                  value={contact.comment}
                  onChange={(event) => setContact((prev) => ({ ...prev, comment: event.target.value }))}
                  placeholder="Коментар до замовлення"
                />
              </label>
            </div>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-5">
          <Card title="Разом">
            <p className="font-serif text-3xl font-extrabold leading-none tracking-tight text-text">
              {money(totals.total)}
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Позицій</dt>
                <dd className="font-semibold tabular-nums text-text">{totals.lines}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Одиниць товару</dt>
                <dd className="font-semibold tabular-nums text-text">{totals.units}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Статус</dt>
                <dd>{currentStatus ? <Chip label={currentStatus.label} tone={currentStatus.tone} /> : '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-text-muted">Дата</dt>
                <dd className="text-text">{dateTime(order.createdAt)}</dd>
              </div>
            </dl>
          </Card>

          <Card title="Зв’язок із покупцем" hint="Зателефонуйте або напишіть — це найшвидший спосіб уточнити деталі.">
            <div className="space-y-2">
              <a
                href={phoneDigits ? `tel:${phoneDigits}` : undefined}
                aria-disabled={!phoneDigits}
                className={`flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm font-semibold transition-colors ${
                  phoneDigits
                    ? 'text-text hover:border-primary/40 hover:text-primary'
                    : 'pointer-events-none text-text-muted/60'
                }`}
              >
                <AdminIcon
                  paths={['M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z']}
                  className="h-4 w-4 shrink-0"
                />
                {order.phone || 'Телефон не вказано'}
              </a>
              <a
                href={order.userEmail ? `mailto:${order.userEmail}` : undefined}
                aria-disabled={!order.userEmail}
                className={`flex items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm font-semibold transition-colors ${
                  order.userEmail
                    ? 'text-text hover:border-primary/40 hover:text-primary'
                    : 'pointer-events-none text-text-muted/60'
                }`}
              >
                <AdminIcon
                  paths={['M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z', 'M3 6l9 7 9-7']}
                  className="h-4 w-4 shrink-0"
                />
                <span className="min-w-0 truncate">{order.userEmail || 'Пошту не вказано'}</span>
              </a>
            </div>
          </Card>

          <Card
            title="Нотатка для себе"
            hint="Покупець цю нотатку не бачить — вона лише у вашій панелі."
            action={
              <button
                type="button"
                disabled={busy}
                onClick={saveNote}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                Зберегти
              </button>
            }
          >
            <textarea
              className={inputClass}
              rows={4}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Наприклад: покупець просив відправити після 18:00"
            />
          </Card>
        </div>
      </div>
    </div>
  )
}
