import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BLOCK_TYPES, normalizeBlockValue } from '../../lib/listingValidation.js'
import { formatDateTimeUk as dateTime } from '../../lib/format.js'
import { listBlocks, createBlock, setBlockActive, deleteBlock } from '../../services/moderationApi.js'
import { AdminIcon, TONE_CLASSES, plural } from './adminNav.js'

// «Блок-лист» — the owner's own list of people who may not use the site.
//
// A block is one value: an e-mail, a phone number, an IP address or one account.
// The server checks it at every door — sign-in, registration, listing creation
// and every request of a signed-in visitor — so a block takes effect at once.
// This screen only writes the rows; the enforcement is server-side.
//
// The value is stored in one comparable form (see normalizeBlockValue), so
// «067 214 55 08» and «+380672145508» are the same person, and the panel shows
// the normalised form under the field while the owner types.

const TYPE_META = {
  email: { label: 'Пошта', icon: ['M4 4h16v16H4z', 'M4 6l8 6 8-6'], placeholder: 'name@example.com' },
  phone: { label: 'Телефон', icon: ['M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z'],
    placeholder: '+380 67 123 45 67',
  },
  device: {
    label: 'Пристрій',
    icon: ['M4 4h16v12H4z', 'M2 20h20', 'M9 16v4', 'M15 16v4'],
    placeholder: 'Ключ пристрою — беріть кнопкою в картці покупця',
  },
  ip: { label: 'IP-адреса', icon: ['M2 12h20', 'M12 2a15 15 0 0 1 0 20', 'M12 2a15 15 0 0 0 0 20', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'],
    placeholder: '203.0.113.10',
  },
  user: { label: 'Акаунт', icon: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'], placeholder: 'ID акаунта' },
}

const TABS = [
  { value: 'active', label: 'Активні' },
  { value: 'lifted', label: 'Зняті' },
  { value: 'all', label: 'Усі' },
]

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

const isActive = (block) => block.active !== false

export default function BlocklistPanel() {
  const [blocks, setBlocks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [tab, setTab] = useState('active')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState('')

  // The form
  const [type, setType] = useState('email')
  const [value, setValue] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    listBlocks()
      .then((rows) => {
        setBlocks(Array.isArray(rows) ? rows : [])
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

  const counts = useMemo(() => {
    const active = blocks.filter(isActive).length
    return { active, lifted: blocks.length - active, all: blocks.length }
  }, [blocks])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return blocks
      .filter((block) => {
        if (tab === 'all') return true
        return tab === 'active' ? isActive(block) : !isActive(block)
      })
      .filter((block) => {
        if (!q) return true
        return [block.value, block.normalizedValue, block.label, block.reason, block.note, block.type]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(q)
      })
      .sort((a, b) => {
        const diff = Number(isActive(b)) - Number(isActive(a))
        if (diff !== 0) return diff
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      })
  }, [blocks, tab, query])

  // What the server will store — shown under the field so the owner sees that
  // two spellings of one number are one block.
  const normalized = useMemo(() => (value.trim() ? normalizeBlockValue(type, value) : ''), [type, value])

  async function submit(event) {
    event.preventDefault()
    setFormError('')
    if (!value.trim()) {
      setFormError('Вкажіть, що саме блокувати.')
      return
    }
    setSaving(true)
    try {
      await createBlock({ type, value: value.trim(), reason: reason.trim(), note: note.trim() })
      setValue('')
      setReason('')
      setNote('')
      setNotice('Блокування додано — воно діє одразу на вході, реєстрації та поданні об’явлень.')
      reload()
    } catch (err) {
      setFormError(String(err.message || err))
    }
    setSaving(false)
  }

  async function toggle(block) {
    setBusyId(block.id)
    try {
      await setBlockActive(block.id, !isActive(block))
      setNotice(isActive(block) ? 'Блокування знято — людина знову має доступ.' : 'Блокування знову активне.')
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  async function remove(block) {
    setBusyId(block.id)
    try {
      await deleteBlock(block.id)
      setNotice('Запис видалено з блок-листа.')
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
        <span>Безпека</span>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">Блок-лист</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">Блок-лист</h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Люди, яким закрито доступ до сайту. Блокування діє одразу — на вхід, реєстрацію, подання
            об’явлень і кожен запит з акаунта. Зняти блокування можна будь-коли, не видаляючи запис.
          </p>
          <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-text-muted">
            Пристрій блокується кнопкою в картці покупця: сайт запам’ятовує браузер, з якого людина
            заходить, і закриває доступ саме йому — інші відвідувачі з таким самим браузером не
            постраждають.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${counts.active} ${plural(counts.active, 'активне блокування', 'активні блокування', 'активних блокувань')}`}
          </p>
        </div>
        <Link
          to="/admin/moderation/queue"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
        >
          <AdminIcon name="shield" className="h-4 w-4" />
          Черга перевірки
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

      <div className="grid gap-4 lg:grid-cols-[380px_1fr] lg:items-start">
        {/* The form — a white card on the dark shell */}
        <form
          onSubmit={submit}
          className="rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:sticky lg:top-4"
        >
          <h2 className="font-serif text-base font-bold text-text">Заблокувати</h2>
          <p className="mt-1 text-xs leading-relaxed text-text-muted">
            Оберіть, що саме блокуєте, і вкажіть значення. Номер телефону зберігається в одному вигляді —
            тому «067 214 55 08» і «+380672145508» це одне блокування.
          </p>

          {/* Segmented switch: e-mail / phone / device / IP / account */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-bg/60 p-1">
            {BLOCK_TYPES.map((item, index) => {
              const active = type === item.value
              // An odd number of choices leaves the last one alone in its row —
              // it takes the whole width instead of a half-empty gap.
              const wide = BLOCK_TYPES.length % 2 === 1 && index === BLOCK_TYPES.length - 1
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => {
                    setType(item.value)
                    setFormError('')
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    wide ? 'col-span-2' : ''
                  } ${
                    active
                      ? 'bg-primary text-white shadow-sm shadow-primary/20'
                      : 'text-text-muted hover:bg-surface hover:text-primary'
                  }`}
                >
                  <AdminIcon paths={TYPE_META[item.value]?.icon} className="h-3.5 w-3.5" />
                  {TYPE_META[item.value]?.label || item.label}
                </button>
              )
            })}
          </div>

          <label htmlFor="block-value" className="mt-4 block text-sm font-semibold text-text">
            {type === 'email'
              ? 'Електронна пошта'
              : type === 'phone'
                ? 'Номер телефону'
                : type === 'device'
                  ? 'Ключ пристрою'
                  : type === 'ip'
                    ? 'IP-адреса'
                    : 'ID акаунта'}
          </label>
          <input
            id="block-value"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={TYPE_META[type]?.placeholder}
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          {normalized && normalized !== value.trim() && (
            <p className="mt-1 text-[11px] text-text-muted">
              Збережеться як <span className="font-mono font-semibold text-text">{normalized}</span>
            </p>
          )}

          <label htmlFor="block-reason" className="mt-3 block text-sm font-semibold text-text">
            Причина
          </label>
          <input
            id="block-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Наприклад: шахрайство, просив передоплату поза сайтом"
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <p className="mt-1 text-[11px] text-text-muted">Цю фразу побачить заблокована людина.</p>

          <label htmlFor="block-note" className="mt-3 block text-sm font-semibold text-text">
            Нотатка для себе
          </label>
          <textarea
            id="block-note"
            rows={2}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Скарги покупців, номер звернення — те, що допоможе згадати"
            className="mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
          />

          {formError && (
            <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="mt-4 w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {saving ? 'Зберігаємо…' : 'Заблокувати'}
          </button>
        </form>

        {/* The list */}
        <div className="space-y-3">
          <div className="rounded-2xl border border-line bg-surface p-3 sm:p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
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
              <div className="relative flex-1 sm:ml-auto sm:max-w-xs">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
                  <AdminIcon
                    paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']}
                    className="h-4 w-4"
                  />
                </span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Пошук за значенням або причиною…"
                  className="w-full rounded-lg border border-line bg-bg/60 py-2 pl-9 pr-3 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 hover:border-primary/30 focus:border-primary focus:bg-surface focus:ring-2 focus:ring-primary/15"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl border border-line bg-surface" />
              ))}
            </div>
          ) : !shown.length ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-buy/10 text-buy">
                <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-5 w-5" />
              </span>
              <p className="mt-4 font-serif text-lg font-bold text-text">
                {tab === 'active' ? 'Нікого не заблоковано' : 'Тут порожньо'}
              </p>
              <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
                {tab === 'active'
                  ? 'Усі користувачі мають доступ до сайту. Додайте блокування формою ліворуч.'
                  : 'У цій групі немає жодного запису.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {shown.map((block) => {
                const meta = TYPE_META[block.type] || TYPE_META.email
                const active = isActive(block)
                const busy = busyId === block.id
                return (
                  <li
                    key={block.id}
                    className={`rounded-2xl border bg-surface p-4 transition-colors ${
                      active ? 'border-line' : 'border-line/60 opacity-75'
                    }`}
                  >
                    <div className="flex flex-wrap items-start gap-3">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                          active ? 'bg-danger/10 text-danger' : 'bg-text-muted/10 text-text-muted'
                        }`}
                      >
                        <AdminIcon paths={meta.icon} className="h-4 w-4" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`break-all text-sm font-semibold text-text ${
                              block.label ? '' : 'font-mono'
                            }`}
                          >
                            {block.label || block.value}
                          </span>
                          <Chip label={meta.label} tone="muted" />
                          <Chip label={active ? 'Активне' : 'Знято'} tone={active ? 'danger' : 'muted'} />
                        </div>

                        {block.label ? (
                          <p className="mt-0.5 break-all font-mono text-[11px] text-text-muted">
                            {block.value}
                          </p>
                        ) : null}

                        {block.reason && (
                          <p className="mt-1 text-xs leading-relaxed text-text">
                            <span className="text-text-muted">Причина: </span>
                            {block.reason}
                          </p>
                        )}
                        {block.note && (
                          <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{block.note}</p>
                        )}
                        <p className="mt-1 text-[11px] text-text-muted">
                          Додано: {dateTime(block.createdAt)}
                          {block.normalizedValue && block.normalizedValue !== block.value
                            ? ` · збережено як ${block.normalizedValue}`
                            : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => toggle(block)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            active
                              ? 'border border-line bg-surface text-text hover:border-primary/40 hover:text-primary'
                              : 'bg-buy text-white hover:brightness-110'
                          }`}
                        >
                          {active ? 'Зняти' : 'Заблокувати знову'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => remove(block)}
                          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                        >
                          Видалити
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
