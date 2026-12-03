import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { create, list, remove, update } from '../../services/api.js'
import { FieldRow, RowsField } from './fields.jsx'
import { AdminIcon } from './adminNav.js'
import { checkoutCounts } from './panels.js'
import {
  CHECKOUT_TEXT_GROUPS,
  DELIVERY_ROW_FIELDS,
  PAYMENT_ROW_FIELDS,
  checkoutTextFields,
  newDeliveryRow,
  newPaymentRow,
  sortRows,
} from './checkoutFields.js'
import {
  CHECKOUT_SETTINGS_DEFAULTS,
  DELIVERY_METHODS_DEFAULTS,
  PAYMENT_METHODS_DEFAULTS,
} from '../../data/checkoutDefaults.js'

// «Оформлення замовлення» — one screen for the whole checkout page.
//
// The buyer's page (/checkout) is made of three collections: the texts of the
// page (`checkoutSettings`), the delivery methods and the payment methods. The
// owner should not have to remember which of the three holds a given line, so
// this screen edits all of them together: grouped text blocks on top, the
// methods as repeatable rows where they belong, and one green «Зберегти» that
// writes everything at once.
//
// Nothing here is a new design language: the blocks, the field rows and the
// sticky action bar are the same ones the generic form uses, so the screen
// reads as one more part of the panel.

const groupById = (id) => CHECKOUT_TEXT_GROUPS.find((group) => group.id === id)

function Section({ title, hint, action, children }) {
  return (
    <section className="rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="font-serif text-base font-bold text-text">{title}</h2>
          {hint ? <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{hint}</p> : null}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

function TextGroup({ group, values, errors, onChange }) {
  if (!group) return null
  return (
    <Section title={group.label} hint={group.hint}>
      <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
        {group.fields.map((field) => (
          <div key={field.name} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
            <FieldRow
              field={field}
              value={values[field.name]}
              onChange={(value) => onChange(field.name, value)}
              error={errors[field.name]}
            />
          </div>
        ))}
      </div>
    </Section>
  )
}

export default function CheckoutPanel({ spec }) {
  const [settings, setSettings] = useState({ ...CHECKOUT_SETTINGS_DEFAULTS })
  const [delivery, setDelivery] = useState([])
  const [payment, setPayment] = useState([])
  const [original, setOriginal] = useState({ delivery: [], payment: [] })
  const [settingsExists, setSettingsExists] = useState(false)

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [dirty, setDirty] = useState(false)

  const counts = useMemo(() => checkoutCounts(delivery, payment), [delivery, payment])

  useEffect(() => {
    let alive = true
    fetchAll()
      .then((data) => {
        if (!alive) return
        apply(data)
        setLoadError('')
      })
      .catch((err) => alive && setLoadError(String(err.message || err)))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  // Leaving with unsaved edits asks first — this screen is long.
  useEffect(() => {
    if (!dirty) return
    const handler = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  function apply(data) {
    setSettings(data.settings)
    setDelivery(data.delivery)
    setPayment(data.payment)
    setOriginal({ delivery: data.originalDelivery, payment: data.originalPayment })
    setSettingsExists(data.settingsExists)
  }

  function setText(name, value) {
    setSettings((prev) => ({ ...prev, [name]: value }))
    setDirty(true)
    setErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev))
  }

  function setRows(collection, rows) {
    if (collection === 'deliveryMethods') setDelivery(rows)
    else setPayment(rows)
    setDirty(true)
  }

  function validate() {
    const next = {}
    for (const field of checkoutTextFields()) {
      const value = settings[field.name]
      if (field.required && (value == null || String(value).trim() === '')) {
        next[field.name] = 'Заповніть це поле'
      }
    }
    const checkRows = (collection, rows, fields) => {
      rows.forEach((row, index) => {
        for (const field of fields) {
          if (!field.required) continue
          const value = row[field.name]
          if (value == null || String(value).trim() === '') {
            next[`${collection}-${index}-${field.name}`] = 'Заповніть це поле'
          }
        }
      })
    }
    checkRows('deliveryMethods', delivery, DELIVERY_ROW_FIELDS)
    checkRows('paymentMethods', payment, PAYMENT_ROW_FIELDS)
    return next
  }

  async function saveRows(collection, rows, originalIds) {
    const kept = new Set()
    for (let index = 0; index < rows.length; index += 1) {
      const row = { ...rows[index], order: index + 1 }
      if (originalIds.includes(String(row.id))) {
        await update(collection, row.id, row)
        kept.add(String(row.id))
      } else {
        const created = await create(collection, row)
        kept.add(String(created?.id ?? row.id))
      }
    }
    for (const id of originalIds) {
      if (!kept.has(String(id))) await remove(collection, id)
    }
  }

  async function save() {
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) {
      setNotice('Перевірте позначені поля — дещо заповнено не так')
      const first = document.querySelector('[data-error="true"]')
      if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setBusy(true)
    try {
      const payload = { ...settings, id: 'checkout', updatedAt: new Date().toISOString() }
      if (settingsExists) await update('checkoutSettings', 'checkout', payload)
      else await create('checkoutSettings', payload)

      await saveRows('deliveryMethods', delivery, original.delivery)
      await saveRows('paymentMethods', payment, original.payment)

      apply(await fetchAll())
      setDirty(false)
      setNotice('Збережено — зміни вже на сторінці оформлення замовлення')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  function resetToDefaults() {
    if (
      !window.confirm(
        'Повернути стандартні тексти, способи доставки та оплати? Зміни з’являться на сайті після натискання «Зберегти».'
      )
    ) {
      return
    }
    setSettings({ ...CHECKOUT_SETTINGS_DEFAULTS })
    setDelivery(sortRows(DELIVERY_METHODS_DEFAULTS, 'delivery'))
    setPayment(sortRows(PAYMENT_METHODS_DEFAULTS, 'payment'))
    setErrors({})
    setDirty(true)
    setNotice('Стандартні налаштування підставлено — натисніть «Зберегти», щоб застосувати')
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-text-muted/10" />
        <div className="h-40 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="font-serif text-lg font-bold text-text">Не вдалося відкрити налаштування</p>
        <p className="mt-1 text-sm text-text-muted">{loadError}</p>
        <Link
          to="/admin"
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          До панелі
        </Link>
      </div>
    )
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
      className="space-y-5 pb-4"
    >
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">Оформлення замовлення</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Оформлення замовлення
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            {spec?.description ||
              'Сторінка, яку покупець бачить після натискання «Купити»: усі написи, способи доставки та оплати.'}
          </p>
          <p className="mt-2 text-xs font-medium text-text-muted">
            Зараз покупцю доступно: {counts.delivery}{' '}
            {counts.delivery === 1 ? 'спосіб доставки' : counts.delivery < 5 ? 'способи доставки' : 'способів доставки'} ·{' '}
            {counts.payment}{' '}
            {counts.payment === 1 ? 'спосіб оплати' : counts.payment < 5 ? 'способи оплати' : 'способів оплати'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/checkout"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            На сайті
            <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
          </a>
          <button
            type="button"
            onClick={resetToDefaults}
            className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            Стандартні налаштування
          </button>
        </div>
      </div>

      {notice ? (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      ) : null}

      <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] px-5 py-4">
        <p className="text-sm leading-relaxed text-text-muted">
          Тут змінюється все, що покупець бачить на сторінці оформлення: заголовок, підписи полів, способи доставки з
          цінами, способи оплати, напис на зеленій кнопці та повідомлення після замовлення. У блоці «Оплата карткою»
          — номер картки, отримувач та інструкція на сторінці оплати. Зміни з’являються на сайті одразу після
          збереження. Вимкніть «Показувати на сайті» у способу доставки чи оплати, щоб тимчасово прибрати його, не
          видаляючи.
        </p>
      </div>

      <TextGroup group={groupById('heading')} values={settings} errors={errors} onChange={setText} />
      <TextGroup group={groupById('fields')} values={settings} errors={errors} onChange={setText} />

      <Section
        title="Способи доставки"
        hint="Кожен рядок — один варіант доставки на сторінці оформлення. Стрілки змінюють порядок, хрестик видаляє."
        action={
          <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-text-muted">
            {delivery.length} {delivery.length === 1 ? 'варіант' : delivery.length < 5 ? 'варіанти' : 'варіантів'}
          </span>
        }
      >
        <div className="px-5 py-5">
          <RowsField
            field={{
              name: 'deliveryMethods',
              type: 'rows',
              fields: DELIVERY_ROW_FIELDS,
              create: newDeliveryRow,
              titleKey: 'name',
              rowFallback: 'Новий спосіб доставки',
              addLabel: '+ Додати спосіб доставки',
              emptyLabel: 'Способів доставки ще немає — покупець не зможе оформити замовлення.',
            }}
            value={delivery}
            onChange={(rows) => setRows('deliveryMethods', rows)}
          />
        </div>
      </Section>

      <TextGroup group={groupById('pickup')} values={settings} errors={errors} onChange={setText} />

      <Section
        title="Способи оплати"
        hint="Кожен рядок — один варіант оплати. «Питати дані компанії» показує покупцю поля для рахунку."
        action={
          <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-semibold text-text-muted">
            {payment.length} {payment.length === 1 ? 'варіант' : payment.length < 5 ? 'варіанти' : 'варіантів'}
          </span>
        }
      >
        <div className="px-5 py-5">
          <RowsField
            field={{
              name: 'paymentMethods',
              type: 'rows',
              fields: PAYMENT_ROW_FIELDS,
              create: newPaymentRow,
              titleKey: 'name',
              rowFallback: 'Новий спосіб оплати',
              addLabel: '+ Додати спосіб оплати',
              emptyLabel: 'Способів оплати ще немає — покупець не зможе підтвердити замовлення.',
            }}
            value={payment}
            onChange={(rows) => setRows('paymentMethods', rows)}
          />
        </div>
      </Section>

      <TextGroup group={groupById('confirm')} values={settings} errors={errors} onChange={setText} />
      <TextGroup group={groupById('payment')} values={settings} errors={errors} onChange={setText} />
      <TextGroup group={groupById('empty')} values={settings} errors={errors} onChange={setText} />

      <div className="sticky bottom-0 z-10 -mx-4 mt-2 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-buy px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {busy ? 'Зберігаємо…' : 'Зберегти'}
          </button>
          <Link
            to="/admin"
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-text-muted transition-colors hover:text-primary"
          >
            Скасувати
          </Link>
          {dirty ? <span className="ml-auto text-xs font-medium text-primary">Є незбережені зміни</span> : null}
        </div>
      </div>
    </form>
  )
}

/** Everything the screen needs, in one round trip. A missing record or an empty
 *  collection falls back to the defaults, so the owner always sees the page as
 *  it is on the site right now. */
async function fetchAll() {
  const [settingsRows, deliveryRows, paymentRows] = await Promise.all([
    list('checkoutSettings'),
    list('deliveryMethods'),
    list('paymentMethods'),
  ])

  const settings = Array.isArray(settingsRows) ? settingsRows : []
  const record = settings.find((row) => String(row?.id) === 'checkout') || settings[0] || null

  const delivery = Array.isArray(deliveryRows) ? deliveryRows : []
  const payment = Array.isArray(paymentRows) ? paymentRows : []

  return {
    settings: { ...CHECKOUT_SETTINGS_DEFAULTS, ...(record || {}) },
    settingsExists: Boolean(record),
    delivery: sortRows(delivery.length ? delivery : DELIVERY_METHODS_DEFAULTS, 'delivery'),
    payment: sortRows(payment.length ? payment : PAYMENT_METHODS_DEFAULTS, 'payment'),
    originalDelivery: delivery.map((row) => String(row.id)),
    originalPayment: payment.map((row) => String(row.id)),
  }
}
