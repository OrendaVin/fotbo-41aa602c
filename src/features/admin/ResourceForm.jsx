import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { create, remove, update } from '../../services/api.js'
import PresenceBadge from '../../components/ui/PresenceBadge.jsx'
import { formatDateTimeUk } from '../../lib/format.js'
import { FieldRow, fieldGroups } from './fields.jsx'
import { useRecord, useRelated } from './useResource.js'
import { publicUrl } from './panels.js'
import { AdminIcon, sectionOf } from './adminNav.js'
import OrderDetail from './OrderDetail.jsx'
import UserDetail from './UserDetail.jsx'
import CheckoutPanel from './CheckoutPanel.jsx'

// The record screen every resource shares. Three shapes live behind one route:
//
//   • an order  → OrderDetail  (status stepper, items, buyer, internal note)
//   • a buyer   → UserDetail   (contacts, role, blocking, orders, password)
//   • everything else → the generic form below, built from admin.config.json
//
// The generic form groups its fields into short blocks, prints the hint under
// each field, validates before saving, and offers "save and add another" so
// filling in ten boxes in a row does not mean ten trips back to the list.

const ORDER_RESOURCES = ['carts', 'orders']
const USER_RESOURCES = ['users', 'accounts']

export default function ResourceForm({ resources, groups = [] }) {
  const { resource, id } = useParams()
  const spec = resources?.[resource]

  if (!spec) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-center">
        <p className="text-text-muted">Розділ «{resource}» не знайдено в налаштуваннях панелі.</p>
        <Link to="/admin" className="mt-3 inline-block text-sm font-semibold text-primary hover:underline">
          Повернутися до панелі
        </Link>
      </div>
    )
  }

  const detail =
    spec.detail ||
    (ORDER_RESOURCES.includes(resource) ? 'order' : USER_RESOURCES.includes(resource) ? 'user' : null)

  // Orders and accounts are created by the visitor, never by the owner: a
  // hand-typed order would break the buyer's real history, and a hand-typed
  // account would have no password the buyer knows. Say so instead of showing
  // a form that cannot work.
  if (id === 'new' && (detail === 'order' || detail === 'user')) {
    return <VisitorCreated resource={resource} spec={spec} kind={detail} resources={resources} groups={groups} />
  }

  // A singleton section (the checkout settings) holds exactly one record: there
  // is nothing to create, only the existing record to edit.
  if (id === 'new' && spec.singleton) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-center">
        <p className="font-serif text-lg font-bold text-text">Цей розділ має лише один запис</p>
        <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-text-muted">
          Налаштування сторінки оформлення існують в одному екземплярі — відкрийте його, щоб змінити написи.
        </p>
        <Link
          to={`/admin/${resource}`}
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          До налаштувань
        </Link>
      </div>
    )
  }

  if (detail === 'order') return <OrderDetail resource={resource} id={id} spec={spec} />
  if (detail === 'user') return <UserDetail resource={resource} id={id} spec={spec} resources={resources} />

  // The checkout page is edited on one screen: its texts AND its delivery /
  // payment methods together (see CheckoutPanel and checkoutFields.js).
  if (spec.detail === 'checkout' || resource === 'checkoutSettings') {
    return <CheckoutPanel resource={resource} spec={spec} />
  }

  return <GenericForm resource={resource} id={id} spec={spec} resources={resources} groups={groups} />
}

function VisitorCreated({ resource, spec, kind, resources, groups }) {
  const section = sectionOf(resources, groups, resource)
  const isOrder = kind === 'order'

  return (
    <div className="space-y-5">
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>{section?.label || 'Розділи'}</span>
        <span className="text-text-muted/40">/</span>
        <Link to={`/admin/${resource}`} className="transition-colors hover:text-primary">
          {spec.label || resource}
        </Link>
      </nav>

      <div className="mx-auto max-w-2xl rounded-2xl border border-line bg-surface px-5 py-8 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
          <AdminIcon resource={resource} group={spec.group} className="h-5 w-5" />
        </span>
        <h1 className="mt-4 font-serif text-xl font-extrabold tracking-tight text-text sm:text-2xl">
          {isOrder ? 'Замовлення створює покупець' : 'Акаунт створює покупець'}
        </h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-text-muted">
          {isOrder
            ? 'Замовлення з’являються тут автоматично, щойно покупець оформлює кошик на сайті. Додати його вручну не можна — інакше сума та історія покупця перестали б бути правдивими. Відкрийте замовлення зі списку, щоб змінити статус, склад або дані покупця.'
            : 'Акаунти створюють самі відвідувачі на сторінці реєстрації — з паролем, який знають лише вони. Тут ви керуєте наявними покупцями: контакти, роль, блокування та новий пароль, якщо покупець його забув.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          <Link
            to={`/admin/${resource}`}
            className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            До списку
          </Link>
          <a
            href={isOrder ? '/cart' : '/register'}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            {isOrder ? 'Сторінка кошика' : 'Сторінка реєстрації'}
            <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </div>
  )
}

function GenericForm({ resource, id, spec, resources, groups }) {
  const navigate = useNavigate()
  const { record, setRecord, loading, error: loadError, isNew } = useRecord(resource, id)
  const fields = useMemo(() => spec.fields || [], [spec])
  const related = useRelated(fields)
  const { notes, groups: blocks } = useMemo(() => fieldGroups(fields), [fields])

  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [dirty, setDirty] = useState(false)

  const values = record || {}
  const section = sectionOf(resources, groups, resource)
  const siteUrl = isNew ? null : publicUrl(resource, values)
  const singular = spec.labelSingular || spec.label || resource

  // Leaving with unsaved edits asks first — a long form is easy to lose.
  useEffect(() => {
    if (!dirty) return
    const handler = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  function setValue(name, value) {
    setRecord((prev) => ({ ...(prev || {}), [name]: value }))
    setDirty(true)
    setErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev))
  }

  function validate() {
    const next = {}
    for (const field of fields) {
      const value = values[field.name]
      const empty = value == null || value === '' || (Array.isArray(value) && !value.length)
      if (field.required && empty) {
        next[field.name] = 'Заповніть це поле'
        continue
      }
      if (!empty && /email/i.test(field.name) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(value))) {
        next[field.name] = 'Перевірте адресу електронної пошти'
      }
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function save({ again = false } = {}) {
    if (!validate()) {
      setNotice('Перевірте позначені поля — дещо заповнено не так')
      return
    }
    setBusy(true)
    try {
      if (isNew) {
        await create(resource, values)
        setDirty(false)
        if (again) {
          setRecord({})
          setErrors({})
          setNotice(`Запис створено. Додайте наступний ${singular.toLowerCase()}.`)
          window.scrollTo({ top: 0, behavior: 'smooth' })
        } else {
          navigate(`/admin/${resource}`)
        }
      } else {
        await update(resource, id, values)
        setDirty(false)
        setNotice('Збережено')
      }
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function onDelete() {
    const name = values.name || values.title || values.label || singular
    if (!window.confirm(`Видалити «${name}»? Цю дію не можна скасувати.`)) return
    setBusy(true)
    try {
      await remove(resource, id)
      navigate(`/admin/${resource}`)
    } catch (err) {
      setNotice(String(err.message || err))
      setBusy(false)
    }
  }

  function cancel() {
    if (dirty && !window.confirm('Є незбережені зміни. Вийти без збереження?')) return
    navigate(`/admin/${resource}`)
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-text-muted/10" />
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-center">
        <p className="font-serif text-lg font-bold text-text">Не вдалося відкрити запис</p>
        <p className="mt-1 text-sm text-text-muted">{loadError}</p>
        <Link
          to={`/admin/${resource}`}
          className="mt-4 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
        >
          До списку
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
      {/* Breadcrumb */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>{section?.label || 'Розділи'}</span>
        <span className="text-text-muted/40">/</span>
        <Link to={`/admin/${resource}`} className="transition-colors hover:text-primary">
          {spec.label || resource}
        </Link>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">{isNew ? 'Новий запис' : 'Редагування'}</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            {isNew ? `Новий ${singular.toLowerCase()}` : values.name || values.title || values.label || singular}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            {spec.description || 'Заповніть поля та збережіть — зміни одразу з’являться на сайті.'}
          </p>
          {resource === 'sellers' && !isNew ? (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-text-muted">
              <span>Зареєстрований: {formatDateTimeUk(values.createdAt)}</span>
              <PresenceBadge lastSeenAt={values.lastSeenAt} isOnline={values.isOnline} />
              {values.lastSeenAt ? (
                <span>Останній раз на сайті: {formatDateTimeUk(values.lastSeenAt)}</span>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {siteUrl ? (
            <a
              href={siteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              На сайті
              <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
            </a>
          ) : null}
          {!isNew && !spec.singleton ? (
            <button
              type="button"
              disabled={busy}
              onClick={onDelete}
              className="rounded-lg border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
            >
              Видалити
            </button>
          ) : null}
        </div>
      </div>

      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      {/* Instructions from the config */}
      {notes.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-primary/20 bg-primary/[0.04] px-5 py-4">
          {notes.map((note) => (
            <p key={note.name} className="text-sm leading-relaxed text-text-muted">
              {note.text}
            </p>
          ))}
        </div>
      )}

      {/* Field blocks */}
      {blocks.map((block) => (
        <section key={block.label} className="rounded-2xl border border-line bg-surface">
          <header className="border-b border-line px-5 py-3.5">
            <h2 className="font-serif text-base font-bold text-text">{block.label}</h2>
          </header>
          <div className="grid gap-5 px-5 py-5 sm:grid-cols-2">
            {block.fields.map((field) => (
              <div
                key={field.name}
                className={
                  field.type === 'textarea' ||
                  field.type === 'files' ||
                  field.type === 'image' ||
                  field.type === 'list'
                    ? 'sm:col-span-2'
                    : ''
                }
              >
                <FieldRow
                  field={field}
                  value={values[field.name]}
                  options={related[field.from]}
                  onChange={(value) => setValue(field.name, value)}
                  error={errors[field.name]}
                />
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* Actions — pinned to the bottom of the screen while the form scrolls */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-2 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-buy px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {busy ? 'Зберігаємо…' : 'Зберегти'}
          </button>
          {isNew ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => save({ again: true })}
              className="rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
            >
              Зберегти й додати ще
            </button>
          ) : null}
          <button
            type="button"
            onClick={cancel}
            className="rounded-lg px-4 py-2.5 text-sm font-medium text-text-muted transition-colors hover:text-primary"
          >
            Скасувати
          </button>
          {dirty ? (
            <span className="ml-auto text-xs font-medium text-primary">Є незбережені зміни</span>
          ) : null}
        </div>
      </div>
    </form>
  )
}
