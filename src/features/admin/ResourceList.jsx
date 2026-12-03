import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { patch, remove } from '../../services/api.js'
import PresenceBadge from '../../components/ui/PresenceBadge.jsx'
import PresenceAvatar from '../../components/ui/PresenceAvatar.jsx'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { formatDateTimeUk, isOnlineNow } from '../../lib/format.js'
import { formatValue, humanize, labelOf } from './fields.jsx'
import { useRecords, useRelated } from './useResource.js'
import {
  AdminIcon,
  STATUS_TONES,
  chipTone,
  plural,
  publishField,
  recordThumb,
  sectionOf,
  thumbField,
} from './adminNav.js'

// The list screen every resource shares: breadcrumb, search, the filters the
// config declares, sorting, a dense table with thumbnails and status chips,
// bulk publish/unpublish, and pagination. Nothing here is per-collection — the
// columns, the filters and the searchable fields all come from admin.config.json.

const PAGE_SIZE = 20

// Accounts and shops carry presence: the owner wants to see, in the list itself,
// when the person registered and whether they are on the site right now.
const PRESENCE_RESOURCES = new Set(['users', 'sellers'])

const PRESENCE_FILTERS = [
  { value: '', label: 'Усі: на сайті' },
  { value: 'online', label: 'Зараз на сайті' },
  { value: 'offline', label: 'Не на сайті' },
]

function Chevron() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-text-muted"
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

function Select({ value, onChange, options, label, className = '' }) {
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={label}
        className="w-full cursor-pointer appearance-none rounded-lg border border-line bg-surface py-2 pl-3 pr-8 text-sm font-medium text-text outline-none transition-colors hover:border-primary/40 focus:border-primary focus:ring-2 focus:ring-primary/15"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Chevron />
    </div>
  )
}

function Chip({ label, tone = 'neutral' }) {
  // The panel's one status pill — see src/components/ui/StatusChip.jsx. A record
  // in a list wears the same chip as an order on the advertising screens.
  return (
    <StatusChip tone={chipTone(tone)} plain>
      {label}
    </StatusChip>
  )
}

/** One table cell. Booleans and selects become chips, everything else is text. */
function Cell({ record, field, related }) {
  const value = record[field.name]

  if (field.type === 'boolean') {
    const on = Boolean(value)
    return <Chip label={on ? field.onLabel || 'Так' : field.offLabel || 'Ні'} tone={on ? 'done' : 'muted'} />
  }

  if (field.type === 'select') {
    if (value == null || value === '') return <span className="text-text-muted">—</span>
    if (Array.isArray(field.options)) {
      const match = field.options.find((o) => String(o.value ?? o.id) === String(value))
      const label = match ? String(match.label ?? match.value ?? value) : String(value)
      const tone = match?.tone || STATUS_TONES[String(value).toLowerCase()] || 'neutral'
      return <Chip label={label} tone={tone} />
    }
    const match = (related || []).find((o) => String(o.id) === String(value))
    return <span className="text-text">{match ? labelOf(match, field.labelKey) : String(value)}</span>
  }

  if (field.type === 'rating') {
    const stars = Math.max(0, Math.min(5, Number(value) || 0))
    if (!stars) return <span className="text-text-muted">—</span>
    return (
      <span className="whitespace-nowrap text-primary" title={`${stars} з 5`}>
        {'★'.repeat(Math.round(stars))}
        <span className="text-text-muted/40">{'★'.repeat(5 - Math.round(stars))}</span>
      </span>
    )
  }

  if (field.type === 'image' || field.type === 'files') {
    const count = Array.isArray(value) ? value.length : value ? 1 : 0
    return <span className="text-text-muted">{count ? `${count} файл(ів)` : '—'}</span>
  }

  return <span className="text-text">{formatValue(value, field, related)}</span>
}

export default function ResourceList({ resources, groups = [], resource: resourceProp, embedded = false }) {
  const params = useParams()
  // A list mounted INSIDE another section («Банерна реклама» › Поля й підвал)
  // is not the page's own title: the section already prints the only h1, so the
  // heading of an embedded list is the h2 of the screen it sits in. The look is
  // identical — only the level changes, which is what a screen reader reads.
  const Heading = embedded ? 'h2' : 'h1'
  // A screen may mount this list for a NAMED collection instead of the one in
  // the address: «Банерна реклама» shows the rail banners (`banners`) inside its
  // own tab, and the tab is a view of a section, not a resource route. Without
  // the prop the address decides, exactly as before.
  const resource = resourceProp || params.resource
  const navigate = useNavigate()
  const spec = resources?.[resource]
  const fields = useMemo(() => spec?.fields || [], [spec])
  const { records, loading, error, reload } = useRecords(resource)
  const related = useRelated(fields)

  const [query, setQuery] = useState('')
  const [filterValues, setFilterValues] = useState({})
  const [presence, setPresence] = useState('')
  const [sort, setSort] = useState('default')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  // A different resource is a different screen: drop every local control.
  useEffect(() => {
    setQuery('')
    setFilterValues({})
    setPresence('')
    setSort('default')
    setPage(1)
    setSelected([])
    setNotice('')
  }, [resource])

  useEffect(() => {
    setPage(1)
  }, [query, filterValues, presence, sort])

  // A singleton section holds exactly one record (the checkout settings), so a
  // one-row table would be a pointless stop: open the record itself.
  useEffect(() => {
    if (!spec?.singleton || loading) return
    if (records.length === 1) navigate(`/admin/${resource}/${records[0].id}`, { replace: true })
  }, [spec, loading, records, resource, navigate])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const labelKeys = useMemo(() => {
    const key = spec?.labelKey
    if (Array.isArray(key)) return key
    return key ? [key] : ['name']
  }, [spec])

  const thumb = useMemo(() => thumbField(spec), [spec])
  const publish = useMemo(() => publishField(spec), [spec])
  const showPresence = PRESENCE_RESOURCES.has(resource)

  // Columns: the config's listFields, minus the ones already in the label cell.
  // For accounts and shops the registration date gets its own column (with the
  // time), so the plain `createdAt` field is dropped to avoid saying it twice.
  const columns = useMemo(() => {
    const names = spec?.listFields?.length
      ? spec.listFields
      : fields.slice(0, 4).map((f) => f.name)
    return names
      .filter((name) => !labelKeys.includes(name) && name !== thumb?.name)
      .filter((name) => !(showPresence && name === 'createdAt'))
      .map((name) => fields.find((f) => f.name === name))
      .filter(Boolean)
  }, [spec, fields, labelKeys, thumb, showPresence])

  const filters = useMemo(() => (spec?.filters || []).filter((f) => f.type === 'boolean' || f.type === 'select'), [spec])

  const sortOptions = useMemo(() => {
    const options = [{ value: 'default', label: 'Як у списку' }]
    options.push({ value: 'label-asc', label: 'Назва: А → Я' }, { value: 'label-desc', label: 'Назва: Я → А' })
    if (records.some((record) => record.createdAt)) {
      options.push({ value: 'newest', label: 'Спочатку нові' }, { value: 'oldest', label: 'Спочатку старі' })
    }
    const moneyField = fields.find((f) => f.type === 'money')
    if (moneyField) {
      const name = moneyField.label || 'Ціна'
      options.push({ value: 'money-asc', label: `${name}: від меншої` }, { value: 'money-desc', label: `${name}: від більшої` })
    }
    return options
  }, [records, fields])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const searchFields = spec?.searchFields?.length ? spec.searchFields : null

    return records.filter((record) => {
      if (q) {
        const haystack = searchFields
          ? searchFields.map((name) => record[name]).join(' ')
          : JSON.stringify(record)
        if (!String(haystack).toLowerCase().includes(q)) return false
      }
      if (presence) {
        const online = isOnlineNow(record)
        if (presence === 'online' && !online) return false
        if (presence === 'offline' && online) return false
      }
      for (const [name, value] of Object.entries(filterValues)) {
        if (value === '' || value == null) continue
        const actual = record[name]
        if (value === 'true' || value === 'false') {
          if (Boolean(actual) !== (value === 'true')) return false
        } else if (String(actual ?? '') !== String(value)) {
          return false
        }
      }
      return true
    })
  }, [records, query, filterValues, spec, presence])

  const sorted = useMemo(() => {
    const list = filtered.slice()
    const label = (record) => labelOf(record, spec?.labelKey).toLowerCase()
    const moneyField = fields.find((f) => f.type === 'money')
    const amount = (record) => Number(record[moneyField?.name]) || 0

    switch (sort) {
      case 'label-asc':
        return list.sort((a, b) => label(a).localeCompare(label(b), 'uk'))
      case 'label-desc':
        return list.sort((a, b) => label(b).localeCompare(label(a), 'uk'))
      case 'newest':
        return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      case 'oldest':
        return list.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0))
      case 'money-asc':
        return list.sort((a, b) => amount(a) - amount(b))
      case 'money-desc':
        return list.sort((a, b) => amount(b) - amount(a))
      default:
        return list
    }
  }, [filtered, sort, spec, fields])

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount)
  const pageRows = sorted.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)
  const pageIds = pageRows.map((record) => String(record.id))
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.includes(id))

  const hasControls = Boolean(query) || Boolean(presence) || Object.values(filterValues).some((v) => v !== '' && v != null)

  function toggleAllOnPage() {
    setSelected((prev) =>
      allOnPage ? prev.filter((id) => !pageIds.includes(id)) : [...new Set([...prev, ...pageIds])],
    )
  }

  function toggleOne(id) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  function resetControls() {
    setQuery('')
    setFilterValues({})
    setPresence('')
    setSort('default')
  }

  async function onDelete(record) {
    const name = labelOf(record, spec.labelKey)
    if (!window.confirm(`Видалити «${name}»? Цю дію не можна скасувати.`)) return
    setBusy(true)
    try {
      await remove(resource, record.id)
      setSelected((prev) => prev.filter((id) => id !== String(record.id)))
      reload()
      setNotice('Запис видалено')
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function bulkPublish(value) {
    if (!publish) return
    setBusy(true)
    try {
      await Promise.all(selected.map((id) => patch(resource, id, { [publish.name]: value })))
      setNotice(value ? 'Опубліковано на сайті' : 'Знято з публікації')
      setSelected([])
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

  async function bulkDelete() {
    const count = selected.length
    if (!count) return
    if (!window.confirm(`Видалити ${count} ${plural(count, 'запис', 'записи', 'записів')}? Цю дію не можна скасувати.`)) return
    setBusy(true)
    try {
      await Promise.all(selected.map((id) => remove(resource, id)))
      setNotice(`Видалено: ${count}`)
      setSelected([])
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusy(false)
  }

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

  const section = sectionOf(resources, groups, resource)
  const total = records.length

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>{section?.label || 'Розділи'}</span>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">{spec.label || resource}</span>
      </nav>

      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Heading className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            {spec.label || resource}
          </Heading>
          {spec.description && (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">{spec.description}</p>
          )}
          <p className="mt-2 text-xs text-text-muted">
            {loading ? 'Завантаження…' : `${total} ${plural(total, 'запис', 'записи', 'записів')} у розділі`}
          </p>
        </div>
        {spec.singleton ? null : (
          <Link
            to={`/admin/${resource}/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-buy px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-buy/20 transition-all hover:brightness-110 active:scale-[0.99]"
          >
            <AdminIcon paths={['M12 5v14', 'M5 12h14']} className="h-4 w-4" />
            Створити
          </Link>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      {/* Toolbar */}
      <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
              <AdminIcon paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']} className="h-4 w-4" />
            </span>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук за назвою, описом, поштою…"
              className="w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showPresence && (
              <Select
                label="Хто на сайті"
                value={presence}
                options={PRESENCE_FILTERS}
                onChange={setPresence}
                className="min-w-[170px]"
              />
            )}
            {filters.map((filter) => {
              const value = filterValues[filter.name] ?? ''
              const options =
                filter.type === 'boolean'
                  ? [
                      { value: '', label: `Усі: ${filter.label.toLowerCase()}` },
                      { value: 'true', label: 'Так' },
                      { value: 'false', label: 'Ні' },
                    ]
                  : [
                      { value: '', label: `Усі: ${filter.label.toLowerCase()}` },
                      ...(filter.options || []).map((option) => ({
                        value: String(option.value ?? option.id),
                        label: String(option.label ?? option.value),
                      })),
                    ]
              return (
                <Select
                  key={filter.name}
                  label={filter.label}
                  value={value}
                  options={options}
                  onChange={(next) => setFilterValues((prev) => ({ ...prev, [filter.name]: next }))}
                  className="min-w-[150px]"
                />
              )
            })}

            <Select
              label="Сортування"
              value={sort}
              options={sortOptions}
              onChange={setSort}
              className="min-w-[170px]"
            />

            {hasControls && (
              <button
                type="button"
                onClick={resetControls}
                className="rounded-lg px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:text-primary"
              >
                Скинути
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bulk actions */}
      {selected.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
          <span className="mr-1 text-sm font-semibold text-text">
            Обрано: {selected.length}
          </span>
          {publish && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => bulkPublish(true)}
                className="rounded-lg bg-buy px-3 py-1.5 text-xs font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
              >
                Опублікувати
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => bulkPublish(false)}
                className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                Зняти з публікації
              </button>
            </>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={bulkDelete}
            className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
          >
            Видалити
          </button>
          <button
            type="button"
            onClick={() => setSelected([])}
            className="ml-auto text-xs font-medium text-text-muted transition-colors hover:text-primary"
          >
            Зняти вибір
          </button>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="space-y-2 rounded-2xl border border-line bg-surface p-4">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-lg bg-text-muted/5" />
          ))}
        </div>
      ) : !sorted.length ? (
        <div className="rounded-2xl border border-line bg-surface px-5 py-10 text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-text-muted/8 text-text-muted">
            <AdminIcon resource={resource} group={spec.group} className="h-5 w-5" />
          </span>
          <p className="mt-4 font-serif text-lg font-bold text-text">
            {total ? 'Нічого не знайдено' : 'Тут ще нічого немає'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
            {total
              ? 'Спробуйте інший запит або скиньте фільтри.'
              : `Створіть перший запис у розділі «${spec.label || resource}» — він одразу з’явиться на сайті.`}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            {total ? (
              <button
                type="button"
                onClick={resetControls}
                className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-text transition hover:border-primary/40 hover:text-primary"
              >
                Скинути фільтри
              </button>
            ) : (
              <Link
                to={`/admin/${resource}/new`}
                className="rounded-lg bg-buy px-4 py-2 text-sm font-semibold text-white transition hover:brightness-110"
              >
                Створити
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          {/* The shared scroll window (`.table-scroll`, the class behind
              ScrollTable): on a phone the table slides inside the card and the
              page itself never moves sideways. The table keeps one width instead
              of crushing nine columns into 320px. */}
          <div
            className="table-scroll"
            role="region"
            aria-label={`${spec.label || resource} — таблиця записів`}
            tabIndex={0}
          >
            <table className="w-full min-w-[46rem] text-left text-[12.5px]">
              <thead className="bg-bg/60">
                <tr className="text-[10px] uppercase tracking-[0.1em] text-text-muted">
                  <th className="w-10 px-3 py-2">
                    <input
                      type="checkbox"
                      checked={allOnPage}
                      onChange={toggleAllOnPage}
                      aria-label="Обрати всі на сторінці"
                      className="h-4 w-4 cursor-pointer rounded border-line accent-primary"
                    />
                  </th>
                  <th className="px-3 py-2 font-bold">{spec.labelSingular || 'Назва'}</th>
                  {columns.map((field) => (
                    <th key={field.name} className="whitespace-nowrap px-3 py-2 font-bold">
                      {humanize(field)}
                    </th>
                  ))}
                  {showPresence && (
                    <>
                      <th className="whitespace-nowrap px-3 py-2 font-bold">Реєстрація</th>
                      <th className="whitespace-nowrap px-3 py-2 font-bold">На сайті</th>
                    </>
                  )}
                  <th className="px-3 py-2 text-right font-bold">Дії</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((record) => {
                  const id = String(record.id)
                  const isSelected = selected.includes(id)
                  const image = recordThumb(record, spec)
                  return (
                    <tr
                      key={id}
                      className={`border-t border-line/70 transition-colors ${
                        isSelected ? 'bg-primary/5' : 'hover:bg-bg/60'
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleOne(id)}
                          aria-label="Обрати запис"
                          className="h-4 w-4 cursor-pointer rounded border-line accent-primary"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-3">
                          {showPresence ? (
                            <PresenceAvatar
                              name={labelOf(record, spec.labelKey)}
                              avatarUrl={record.avatarUrl}
                              lastSeenAt={record.lastSeenAt}
                              isOnline={record.isOnline}
                              size="sm"
                            />
                          ) : (
                            thumb && (
                              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg">
                                {image ? (
                                  <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
                                ) : (
                                  <AdminIcon resource={resource} group={spec.group} className="h-4 w-4 text-text-muted/50" />
                                )}
                              </span>
                            )
                          )}
                          <Link
                            to={`/admin/${resource}/${id}`}
                            className="block max-w-[22rem] truncate font-semibold text-text transition-colors hover:text-primary"
                            title={labelOf(record, spec.labelKey)}
                          >
                            {labelOf(record, spec.labelKey) || 'Без назви'}
                          </Link>
                        </div>
                      </td>
                      {columns.map((field) => (
                        <td key={field.name} className="px-3 py-2.5 align-middle">
                          <Cell record={record} field={field} related={related[field.from]} />
                        </td>
                      ))}
                      {showPresence && (
                        <>
                          <td className="whitespace-nowrap px-3 py-2.5 align-middle text-xs text-text-muted">
                            {record.createdAt ? formatDateTimeUk(record.createdAt) : '—'}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 align-middle">
                            <PresenceBadge lastSeenAt={record.lastSeenAt} isOnline={record.isOnline} />
                          </td>
                        </>
                      )}
                      <td className="whitespace-nowrap px-3 py-2.5 text-right">
                        <Link
                          to={`/admin/${resource}/${id}`}
                          className="rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
                        >
                          Редагувати
                        </Link>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onDelete(record)}
                          className="ml-1 rounded-md px-2 py-1 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
                        >
                          Видалити
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
            <p className="text-xs text-text-muted">
              Показано {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, sorted.length)} з{' '}
              {sorted.length}
            </p>
            {pageCount > 1 && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-40"
                >
                  Назад
                </button>
                {Array.from({ length: pageCount }, (_, index) => index + 1)
                  .filter((number) => Math.abs(number - currentPage) < 3 || number === 1 || number === pageCount)
                  .map((number, index, list) => (
                    <span key={number} className="flex items-center gap-1">
                      {index > 0 && number - list[index - 1] > 1 && (
                        <span className="px-1 text-xs text-text-muted">…</span>
                      )}
                      <button
                        type="button"
                        onClick={() => setPage(number)}
                        aria-current={number === currentPage ? 'page' : undefined}
                        className={`min-w-[30px] rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                          number === currentPage
                            ? 'bg-primary text-white'
                            : 'border border-line text-text hover:border-primary/40 hover:text-primary'
                        }`}
                      >
                        {number}
                      </button>
                    </span>
                  ))}
                <button
                  type="button"
                  onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
                  disabled={currentPage === pageCount}
                  className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-text transition hover:border-primary/40 hover:text-primary disabled:opacity-40"
                >
                  Далі
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
