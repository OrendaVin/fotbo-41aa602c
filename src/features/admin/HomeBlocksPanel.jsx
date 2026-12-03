import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchAdminHomeConfig, saveHomeBlocks } from '../../services/homepageApi.js'
import { AdminIcon, HOME_BANNERS_PATH, TONE_CLASSES } from './adminNav.js'
import { homeControlSummary } from './panels.js'
import HomeControlNav from './HomeControlNav.jsx'

// ── «Блоки головної» ────────────────────────────────────────────────────────
// The front page is a list of named bands, and this screen is that list in
// reading order: what a visitor meets first, second, third — switch a band off,
// move it up, decide how many listings it holds, rewrite its heading.
//
// NINE OF THE THIRTEEN BANDS ARE THE OWNER'S TO MOVE. The banner, the category
// grid, the quick actions, the two ad places, the sellers, the questions, the
// benefits and the closing band are all rows of db.json `homepageBlocks`; the
// screen writes them through /api/home/admin/blocks, which validates a key
// against `src/lib/homeBlocks.js` before anything reaches the file. No block can
// be DELETED — only switched off, so a page can never lose a section the code
// knows how to draw.
//
// THREE RULES THIS SCREEN KEEPS VISIBLE:
//   • a hidden band is still listed, with the reason it is hidden — hiding is a
//     decision, not a disappearance;
//   • the count field only appears on bands that actually hold a list (a banner
//     has none), so no number is offered where it would do nothing;
//   • the paid bands point at their own screen («Рекламні банери»), because a
//     block switch decides whether the strip is drawn, not which banner fills it.
//
// Everything is a draft until «Зберегти зміни» — moving a band by four presses
// writes db.json once, and nothing reaches the live page while the owner is
// still thinking.

const inputClass =
  'w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs font-medium text-text outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15'

const toDraft = (block) => ({
  key: block.key,
  label: block.label,
  hint: block.hint || '',
  visible: block.visible !== false,
  sortOrder: Number(block.sortOrder) || 0,
  itemsLimit: Number(block.itemsLimit) || 0,
  title: block.title || '',
  slotKey: block.settings?.slotKey || '',
  actions: Array.isArray(block.settings?.actions) ? block.settings.actions : [],
  defaults: {
    visible: block.defaults?.visible !== false,
    itemsLimit: Number(block.defaults?.itemsLimit) || 0,
    title: block.defaults?.title || '',
    slotKey: block.defaults?.slotKey || '',
    actions: Array.isArray(block.defaults?.actions) ? block.defaults.actions : [],
  },
})

// What the server receives. `hint`, `label` and `tone` are the code's own words
// (they are explained in src/lib/homeBlocks.js) — the panel edits the switches,
// and a payload never carries a heading the code needs to stay readable.
const payloadOf = (row) => ({
  key: row.key,
  visible: row.visible,
  sortOrder: row.sortOrder,
  itemsLimit: row.itemsLimit,
  titleOverride: row.title,
  slotKey: row.slotKey,
  actions: row.actions,
})

const sameRow = (a, b) => JSON.stringify(payloadOf(a)) === JSON.stringify(payloadOf(b))

function Switch({ checked, onChange, onLabel = 'Показується', offLabel = 'Приховано', id }) {
  return (
    <label htmlFor={id} className="inline-flex cursor-pointer select-none items-center gap-2">
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-primary' : 'bg-text-muted/30'
        }`}
      >
        <span
          className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
      <input
        id={id}
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(event) => onChange(event.target.checked)}
        className="sr-only"
      />
      <span className={`text-[11px] font-semibold ${checked ? 'text-buy' : 'text-text-muted'}`}>
        {checked ? onLabel : offLabel}
      </span>
    </label>
  )
}

function MoveButtons({ index, last, label, onMove }) {
  const button =
    'grid h-5 w-5 place-items-center rounded border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-30 disabled:hover:border-line disabled:hover:text-text-muted'
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        className={button}
        onClick={() => onMove(-1)}
        disabled={index === 0}
        aria-label={`${label}: підняти вище`}
        title="Підняти вище"
      >
        <AdminIcon paths={['M6 15l6-6 6 6']} className="h-3 w-3" />
      </button>
      <button
        type="button"
        className={button}
        onClick={() => onMove(1)}
        disabled={last}
        aria-label={`${label}: опустити нижче`}
        title="Опустити нижче"
      >
        <AdminIcon paths={['M6 9l6 6 6-6']} className="h-3 w-3" />
      </button>
    </div>
  )
}

export default function HomeBlocksPanel() {
  const [config, setConfig] = useState(null)
  const [rows, setRows] = useState([])
  const [saved, setSaved] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedAt, setSavedAt] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const data = await fetchAdminHomeConfig()
    if (!data) {
      setError('Не вдалося прочитати головну сторінку. Оновіть сторінку й спробуйте ще раз.')
      setLoading(false)
      return
    }
    const draft = (data.blocks || []).map(toDraft)
    setConfig(data)
    setRows(draft)
    setSaved(draft)
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const summary = useMemo(
    () => homeControlSummary({ blocks: rows, banners: config?.banners || [] }),
    [rows, config]
  )

  const dirtyKeys = useMemo(
    () => rows.filter((row) => !saved.some((item) => item.key === row.key && sameRow(item, row))).map((row) => row.key),
    [rows, saved]
  )

  const setRow = (key, patch) => {
    setSavedAt('')
    setRows((prev) => prev.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  // One press moves a band one step and renumbers the whole list (10, 20, 30…),
  // so two rows that once shared a number can never argue over their order again.
  const move = (key, direction) => {
    setSavedAt('')
    setRows((prev) => {
      const list = [...prev].sort((a, b) => a.sortOrder - b.sortOrder)
      const index = list.findIndex((row) => row.key === key)
      const target = index + direction
      if (index === -1 || target < 0 || target >= list.length) return prev
      const [item] = list.splice(index, 1)
      list.splice(target, 0, item)
      return list.map((row, position) => ({ ...row, sortOrder: (position + 1) * 10 }))
    })
  }

  const resetRow = (key) => {
    const row = rows.find((item) => item.key === key)
    if (!row) return
    const defaults = row.defaults
    setRow(key, {
      visible: defaults.visible,
      itemsLimit: defaults.itemsLimit,
      title: defaults.title,
      slotKey: defaults.slotKey,
      actions: defaults.actions,
    })
  }

  const toggleAction = (slug) => {
    const row = rows.find((item) => item.key === 'quickActions')
    if (!row) return
    const chosen = new Set(row.actions)
    if (chosen.has(slug)) chosen.delete(slug)
    else chosen.add(slug)
    // The strip keeps the order of the six actions as they are written in the
    // code, not the order the owner happened to tick them: «Продати» always
    // leads, because it is the one that earns for a marketplace.
    const order = (config?.quickActionKeys || []).filter((key) => chosen.has(key))
    setRow('quickActions', { actions: order })
  }

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const result = await saveHomeBlocks(rows.map(payloadOf))
      const draft = (result?.blocks || []).map(toDraft)
      if (draft.length) {
        setRows(draft)
        setSaved(draft)
      } else {
        setSaved(rows)
      }
      setSavedAt(new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }))
    } catch (err) {
      setError(String(err.message || err))
    }
    setSaving(false)
  }

  const ordered = useMemo(
    () => [...rows].sort((a, b) => a.sortOrder - b.sortOrder),
    [rows]
  )

  if (loading) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-xs text-text-muted">
        Читаємо блоки головної…
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <AdminIcon name="layout" className="h-4 w-4" />
              </span>
              <h1 className="font-serif text-lg font-bold text-text">Блоки головної</h1>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-snug text-text-muted">
              Смуги, з яких збирається головна, у тому порядку, у якому їх бачить покупець.
              Вимкніть смугу, щоб прибрати її з сайту, не видаляючи, і задайте, скільки оголошень
              вона показує.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              Відкрити головну
            </Link>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !dirtyKeys.length}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {saving ? 'Зберігаємо…' : 'Зберегти зміни'}
            </button>
          </div>
        </div>

        <HomeControlNav />
      </header>

      {error ? (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}

      {savedAt && !dirtyKeys.length ? (
        <p className="rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold text-buy">
          Збережено о {savedAt}. Головна вже показує цей порядок.
        </p>
      ) : null}

      {/* What is on the page right now — one sentence, no second list to read. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2">
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES[summary.tone]}`}>
          {summary.label}
        </span>
        <span className="text-[11px] text-text-muted">{summary.hint}</span>
        {dirtyKeys.length ? (
          <span className="ml-auto text-[11px] font-semibold text-primary">
            Незбережених змін: {dirtyKeys.length}
          </span>
        ) : null}
      </div>

      <ol className="space-y-2">
        {ordered.map((row, index) => {
          const changed = dirtyKeys.includes(row.key)
          const isAd = Boolean(row.defaults.slotKey || row.slotKey)
          const hasList = row.defaults.itemsLimit > 0 || row.itemsLimit > 0
          const isQuickActions = row.key === 'quickActions'
          const accent = changed ? 'border-primary/40' : 'border-line'

          return (
            <li key={row.key} className={`rounded-xl border ${accent} bg-surface`}>
              <div className="flex items-start gap-2 p-2.5">
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <span className="text-[10px] font-bold tabular-nums text-text-muted">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <MoveButtons
                    index={index}
                    last={index === ordered.length - 1}
                    label={row.label}
                    onMove={(direction) => move(row.key, direction)}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-xs font-bold text-text">{row.label}</span>
                    {changed ? (
                      <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${TONE_CLASSES.new}`}>
                        не збережено
                      </span>
                    ) : null}
                    {!row.visible ? (
                      <span className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${TONE_CLASSES.muted}`}>
                        приховано
                      </span>
                    ) : null}
                    <code className="rounded bg-bg px-1 py-0.5 text-[10px] text-text-muted">{row.key}</code>
                  </div>

                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-text-muted">{row.hint}</p>

                  <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                        На сайті
                      </span>
                      <Switch
                        id={`visible-${row.key}`}
                        checked={row.visible}
                        onChange={(value) => setRow(row.key, { visible: value })}
                      />
                    </div>

                    {hasList ? (
                      <div>
                        <label
                          htmlFor={`limit-${row.key}`}
                          className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted"
                        >
                          Скільки показувати
                        </label>
                        <input
                          id={`limit-${row.key}`}
                          type="number"
                          min="1"
                          max="60"
                          inputMode="numeric"
                          className={inputClass}
                          value={row.itemsLimit}
                          onChange={(event) => {
                            const raw = event.target.value
                            // A band holds at least one card: «0» would ask the
                            // page for an empty row, which the feed turns back
                            // into one item. Clamped here so the field and the
                            // site can never disagree.
                            const next = raw === '' ? '' : Math.max(1, Math.min(60, Math.round(Number(raw) || 1)))
                            setRow(row.key, { itemsLimit: next })
                          }}
                        />
                        <span className="mt-0.5 block text-[10px] text-text-muted">
                          від 1 до 60 · за замовчуванням {row.defaults.itemsLimit}
                        </span>
                      </div>
                    ) : null}

                    <div>
                      <label
                        htmlFor={`title-${row.key}`}
                        className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted"
                      >
                        Заголовок на сторінці
                      </label>
                      <input
                        id={`title-${row.key}`}
                        type="text"
                        className={inputClass}
                        placeholder="Автоматичний"
                        value={row.title}
                        onChange={(event) => setRow(row.key, { title: event.target.value })}
                      />
                    </div>

                    {isAd ? (
                      <div>
                        <label
                          htmlFor={`slot-${row.key}`}
                          className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted"
                        >
                          Рекламне місце
                        </label>
                        <select
                          id={`slot-${row.key}`}
                          className={inputClass}
                          value={row.slotKey}
                          onChange={(event) => setRow(row.key, { slotKey: event.target.value })}
                        >
                          <option value="">— без місця —</option>
                          {(config?.slots || []).map((slot) => (
                            <option key={slot.key} value={slot.key}>
                              {slot.label}
                            </option>
                          ))}
                        </select>
                        <Link
                          to={HOME_BANNERS_PATH}
                          className="mt-0.5 inline-block text-[10px] font-semibold text-primary hover:underline"
                        >
                          Який банер тут показується →
                        </Link>
                      </div>
                    ) : null}
                  </div>

                  {isQuickActions ? (
                    <div className="mt-2 rounded-lg border border-line bg-bg/60 p-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                        Які дії показувати
                      </span>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {(config?.quickActions || []).map((action) => {
                          const on = row.actions.includes(action.slug)
                          return (
                            <button
                              key={action.slug}
                              type="button"
                              aria-pressed={on}
                              title={action.hint}
                              onClick={() => toggleAction(action.slug)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                on
                                  ? 'border-primary bg-primary/10 text-primary'
                                  : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                              }`}
                            >
                              {action.label}
                            </button>
                          )
                        })}
                      </div>
                      <p className="mt-1 text-[10px] leading-snug text-text-muted">
                        {row.actions.length
                          ? 'Кнопки йдуть у цьому порядку зліва направо.'
                          : 'Нічого не вибрано — показуються всі шість дій.'}
                      </p>
                    </div>
                  ) : null}

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => resetRow(row.key)}
                      className="rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      Стандартні налаштування
                    </button>
                    <span className="text-[10px] text-text-muted">
                      {row.itemsLimit === 0 && !hasList ? 'Без списку — смуга на всю ширину' : `Порядок ${row.sortOrder}`}
                    </span>
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
        <p className="max-w-xl text-[11px] leading-snug text-text-muted">
          Прибрати смугу зовсім не можна — її можна лише вимкнути. Так головна ніколи не втратить
          розділ, який сайт уміє малювати.
        </p>
        <div className="flex items-center gap-2">
          <Link
            to="/admin/home-categories"
            className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            Категорії головної
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirtyKeys.length}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
          >
            {saving ? 'Зберігаємо…' : 'Зберегти зміни'}
          </button>
        </div>
      </div>
    </div>
  )
}
