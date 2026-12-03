import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createHomeCategory,
  fetchAdminHomeCategories,
  removeHomeCategory,
  reorderHomeCategories,
  updateHomeCategory,
} from '../../services/homepageApi.js'
import { AdminIcon, plural } from './adminNav.js'
import HomeControlNav from './HomeControlNav.jsx'

// ── «Категорії головної» ────────────────────────────────────────────────────
// The tiles under the banner and the chips inside each tile, in the order a
// buyer reads them. This is the screen where a shop changes its own front door:
// «Автомобілі» renamed, «Шини та диски» switched off, «Робота» moved up, a chip
// re-aimed at another slice of the catalogue.
//
// TWO KINDS OF ROW, ONE LIST. A row with no parent is a TILE in the grid; a row
// with a parent is a CHIP inside that tile («Седани» in «Автомобілі»). The panel
// draws them exactly that way, and the server's `/api/home/admin/categories`
// refuses a parent that does not exist — so an orphan chip can never be saved.
//
// WHAT A ROW DOES NOT OWN: where a tile can HONESTLY lead. `src/data/homeCategories.js`
// still knows the sections and the search stems of the catalogue; the owner's
// `query` (`category=cars&q=седан`) is laid on top of it. That is why the screen
// prints the real address under every tile: if the address the site opens looks
// wrong, the query is wrong, and the owner sees it before a buyer does.
//
// EVERY WRITE IS IMMEDIATE AND NAMED. Hiding a tile, moving it, renaming it and
// deleting it each save on their own and then report what happened in one line —
// no silent change on a public page.

const inputClass =
  'w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs font-medium text-text outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15'

const byOrder = (a, b) =>
  (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) || String(a.slug).localeCompare(String(b.slug))

function IconButton({ label, onClick, paths, disabled = false, tone = 'muted', armed = false }) {
  const palette =
    tone === 'danger'
      ? 'hover:border-danger/40 hover:text-danger'
      : 'hover:border-primary/40 hover:text-primary'
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      // `armed` is the second press of a delete: the button turns red before
      // anything is removed, so nobody loses a tile by one stray click.
      className={`grid h-6 w-6 shrink-0 place-items-center rounded border transition-colors disabled:opacity-30 ${
        armed ? 'border-danger/40 bg-danger/10 text-danger' : 'border-line bg-surface text-text-muted'
      } ${palette} disabled:hover:border-line disabled:hover:text-text-muted`}
    >
      <AdminIcon paths={paths} className="h-3 w-3" />
    </button>
  )
}

const ARROW_UP = ['M6 15l6-6 6 6']
const ARROW_DOWN = ['M6 9l6 6 6-6']
const EYE = ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']
const EYE_OFF = ['M17.9 17.9A10 10 0 0 1 12 20 10 10 0 0 1 3 14', 'M1 1l22 22', 'M9.9 4.2A10 10 0 0 1 12 4a10 10 0 0 1 9 6']
const CHECK = ['M20 6L9 17l-5-5']
const CROSS = ['M18 6L6 18', 'M6 6l12 12']

export default function HomeCategoriesPanel() {
  const [rows, setRows] = useState([])
  const [tiles, setTiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [edits, setEdits] = useState({})
  const [confirmId, setConfirmId] = useState('')
  const [chipForm, setChipForm] = useState({ parent: '', name: '', query: '' })
  const [newTile, setNewTile] = useState({ open: false, name: '', query: '', hint: '' })

  const apply = useCallback((data) => {
    setRows(Array.isArray(data?.rows) ? data.rows : [])
    setTiles(Array.isArray(data?.tiles) ? data.tiles : [])
  }, [])

  const refresh = useCallback(async () => {
    const data = await fetchAdminHomeCategories()
    if (!data) {
      setError('Не вдалося прочитати категорії. Оновіть сторінку.')
      setLoading(false)
      return
    }
    apply(data)
    setLoading(false)
  }, [apply])

  useEffect(() => {
    refresh()
  }, [refresh])

  const tileMeta = useMemo(() => {
    const map = {}
    tiles.forEach((tile) => {
      map[tile.slug] = tile
    })
    return map
  }, [tiles])

  const parents = useMemo(() => rows.filter((row) => !row.parentSlug).sort(byOrder), [rows])

  const chipsOf = useCallback(
    (slug) => rows.filter((row) => row.parentSlug === slug).sort(byOrder),
    [rows]
  )

  const valueOf = (row, field, fallback) => {
    const edit = edits[row.id]
    if (edit && Object.prototype.hasOwnProperty.call(edit, field)) return edit[field]
    return row[field] ?? fallback
  }

  const isDirty = (row) =>
    Object.entries(edits[row.id] || {}).some(([field, value]) => String(value ?? '') !== String(row[field] ?? ''))

  const setEdit = (id, field, value) => {
    setNotice('')
    setEdits((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [field]: value } }))
  }

  const clearEdit = (id) => {
    setEdits((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const run = async (id, action, success) => {
    setBusy(id)
    setError('')
    setNotice('')
    try {
      const result = await action()
      if (result?.row) {
        setRows((prev) => prev.map((row) => (row.id === result.row.id ? result.row : row)))
      }
      if (Array.isArray(result?.tiles)) setTiles(result.tiles)
      if (success) setNotice(success)
      return result
    } catch (err) {
      setError(String(err.message || err))
      return null
    } finally {
      setBusy('')
    }
  }

  const saveRow = async (row) => {
    const name = String(valueOf(row, 'name', '')).trim()
    if (!name) {
      setError('Назва не може бути порожньою.')
      return
    }
    const result = await run(
      row.id,
      () =>
        updateHomeCategory(row.id, {
          name,
          query: String(valueOf(row, 'query', '')).trim(),
          hint: String(valueOf(row, 'hint', '')).trim(),
        }),
      `«${name}» збережено.`
    )
    if (result) clearEdit(row.id)
  }

  const toggleVisible = (row) => {
    const isChip = Boolean(row.parentSlug)
    const word = isChip ? 'Підкатегорію' : 'Плитку'
    return run(
      row.id,
      () => updateHomeCategory(row.id, { visible: !row.visible }),
      row.visible
        ? `${word} «${row.name}» приховано з головної.`
        : `${word} «${row.name}» повернуто на головну.`
    )
  }

  // A move is one request for the whole level: the server renumbers the rows
  // (10, 20, 30…) so two tiles can never share a place in the grid.
  const move = async (row, direction, siblings, parentSlug) => {
    const index = siblings.findIndex((item) => item.id === row.id)
    const target = index + direction
    if (index === -1 || target < 0 || target >= siblings.length) return

    const order = siblings.map((item) => item.id)
    order.splice(index, 1)
    order.splice(target, 0, row.id)

    setBusy(row.id)
    setError('')
    setNotice('')
    try {
      await reorderHomeCategories(order, { parentSlug })
      await refresh()
      setNotice('Порядок збережено.')
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy('')
  }

  const handleDelete = async (row) => {
    if (confirmId !== row.id) {
      setConfirmId(row.id)
      setNotice('')
      return
    }
    setConfirmId('')
    setBusy(row.id)
    setError('')
    try {
      await removeHomeCategory(row.id)
      await refresh()
      setNotice(`«${row.name}» видалено.`)
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy('')
  }

  const addChip = async (tile) => {
    const name = chipForm.name.trim()
    if (!name) {
      setError('Вкажіть назву підкатегорії.')
      return
    }
    setBusy(tile.id)
    setError('')
    try {
      await createHomeCategory({ name, query: chipForm.query.trim(), parentSlug: tile.slug })
      setChipForm({ parent: '', name: '', query: '' })
      await refresh()
      setNotice(`Підкатегорію «${name}» додано.`)
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy('')
  }

  const addTile = async () => {
    const name = newTile.name.trim()
    if (!name) {
      setError('Вкажіть назву категорії.')
      return
    }
    setBusy('new')
    setError('')
    try {
      await createHomeCategory({ name, query: newTile.query.trim(), hint: newTile.hint.trim() })
      setNewTile({ open: false, name: '', query: '', hint: '' })
      await refresh()
      setNotice(`Категорію «${name}» додано в кінець сітки.`)
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy('')
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-xs text-text-muted">
        Читаємо категорії головної…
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
                <AdminIcon name="category" className="h-4 w-4" />
              </span>
              <h1 className="font-serif text-lg font-bold text-text">Категорії головної</h1>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-snug text-text-muted">
              Плитки під банером і підкатегорії в кожній із них. Назва, порядок, видимість і те,
              який зріз каталогу відкриває плитка — усе змінюється тут і одразу видно на сайті.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/catalog"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              Відкрити каталог
            </Link>
            <button
              type="button"
              onClick={() => setNewTile((prev) => ({ ...prev, open: !prev.open }))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110"
            >
              {newTile.open ? 'Закрити форму' : '+ Нова категорія'}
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
      {notice ? (
        <p className="rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold text-buy">
          {notice}
        </p>
      ) : null}

      <div className="rounded-xl border border-line bg-surface px-3 py-2">
        <p className="text-[11px] leading-relaxed text-text-muted">
          <strong className="text-text">Куди веде</strong> — параметри каталогу через «&amp;»:
          <code className="mx-1 rounded bg-bg px-1">category=cars</code>
          <code className="mx-1 rounded bg-bg px-1">q=седан</code>
          <code className="mx-1 rounded bg-bg px-1">city=Київ</code>.
          Порожньо — плитка відкриває свій розділ, як задумано в каталозі. Адреса під кожною
          плиткою показує, що саме побачить покупець.
        </p>
      </div>

      {newTile.open ? (
        <section className="rounded-xl border border-primary/40 bg-surface p-3">
          <h2 className="text-xs font-bold text-text">Нова категорія</h2>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                Назва
              </span>
              <input
                className={inputClass}
                value={newTile.name}
                onChange={(event) => setNewTile((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="Наприклад, Шини та диски"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                Куди веде
              </span>
              <input
                className={inputClass}
                value={newTile.query}
                onChange={(event) => setNewTile((prev) => ({ ...prev, query: event.target.value }))}
                placeholder="category=cars&q=шини"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                Підпис під назвою
              </span>
              <input
                className={inputClass}
                value={newTile.hint}
                onChange={(event) => setNewTile((prev) => ({ ...prev, hint: event.target.value }))}
                placeholder="Короткий рядок"
              />
            </label>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={addTile}
              disabled={busy === 'new'}
              className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
            >
              {busy === 'new' ? 'Додаємо…' : 'Додати категорію'}
            </button>
            <button
              type="button"
              onClick={() => setNewTile({ open: false, name: '', query: '', hint: '' })}
              className="rounded-lg border border-line px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              Скасувати
            </button>
          </div>
        </section>
      ) : null}

      <ol className="space-y-2">
        {parents.map((tile, index) => {
          const meta = tileMeta[tile.slug]
          const chips = chipsOf(tile.slug)
          const count = Number(meta?.count) || 0
          const dirty = isDirty(tile)

          return (
            <li
              key={tile.id}
              className={`rounded-xl border bg-surface ${dirty ? 'border-primary/40' : 'border-line'}`}
            >
              <div className="flex items-start gap-2 p-2.5">
                <div className="flex flex-col items-center gap-1 pt-0.5">
                  <span className="text-[10px] font-bold tabular-nums text-text-muted">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <IconButton
                    label={`${tile.name}: підняти вище`}
                    paths={ARROW_UP}
                    disabled={index === 0 || busy === tile.id}
                    onClick={() => move(tile, -1, parents, '')}
                  />
                  <IconButton
                    label={`${tile.name}: опустити нижче`}
                    paths={ARROW_DOWN}
                    disabled={index === parents.length - 1 || busy === tile.id}
                    onClick={() => move(tile, 1, parents, '')}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input
                      className={`${inputClass} max-w-[16rem] flex-1`}
                      value={valueOf(tile, 'name', '')}
                      onChange={(event) => setEdit(tile.id, 'name', event.target.value)}
                      aria-label={`Назва категорії ${tile.name}`}
                    />
                    <span className="rounded-full border border-line bg-bg px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                      {count} {plural(count, 'оголошення', 'оголошення', 'оголошень')}
                    </span>
                    {dirty ? (
                      <IconButton
                        label={`Зберегти ${tile.name}`}
                        paths={CHECK}
                        disabled={busy === tile.id}
                        onClick={() => saveRow(tile)}
                      />
                    ) : null}
                    <IconButton
                      label={tile.visible ? `Приховати ${tile.name}` : `Показати ${tile.name}`}
                      paths={tile.visible ? EYE : EYE_OFF}
                      disabled={busy === tile.id}
                      onClick={() => toggleVisible(tile)}
                    />
                    <IconButton
                      label={confirmId === tile.id ? 'Натисніть ще раз, щоб видалити' : `Видалити ${tile.name}`}
                      paths={CROSS}
                      tone="danger"
                      armed={confirmId === tile.id}
                      disabled={busy === tile.id}
                      onClick={() => handleDelete(tile)}
                    />
                    {confirmId === tile.id ? (
                      <span className="text-[10px] font-semibold text-danger">
                        Ще раз — і плитка зникне разом із підкатегоріями
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                      Куди веде
                    </span>
                    <input
                      className={`${inputClass} max-w-[18rem] flex-1`}
                      value={valueOf(tile, 'query', '')}
                      onChange={(event) => setEdit(tile.id, 'query', event.target.value)}
                      placeholder="category=cars&q=седан"
                      aria-label={`Адреса категорії ${tile.name}`}
                    />
                    {meta?.href ? (
                      <Link
                        to={meta.href}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-[10px] text-primary hover:underline"
                      >
                        {meta.href}
                      </Link>
                    ) : null}
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-text-muted">
                    <span>{tile.visible ? 'На головній' : 'Прихована з головної'}</span>
                    {meta?.chips?.length ? <span>· підкатегорій: {meta.chips.length}</span> : null}
                  </div>

                  {/* The chips inside the tile. */}
                  <div className="mt-2 rounded-lg border border-line bg-bg/60 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                        Підкатегорії
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setChipForm((prev) =>
                            prev.parent === tile.slug
                              ? { parent: '', name: '', query: '' }
                              : { parent: tile.slug, name: '', query: '' }
                          )
                        }
                        className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        {chipForm.parent === tile.slug ? 'Закрити' : '+ Підкатегорія'}
                      </button>
                    </div>

                    {chips.length ? (
                      <ul className="mt-1.5 space-y-1">
                        {chips.map((chip, chipIndex) => {
                          const chipDirty = isDirty(chip)
                          return (
                            <li
                              key={chip.id}
                              className="flex flex-wrap items-center gap-1.5 rounded border border-line/70 bg-surface px-1.5 py-1"
                            >
                              <input
                                className={`${inputClass} min-w-[7rem] flex-1`}
                                value={valueOf(chip, 'name', '')}
                                onChange={(event) => setEdit(chip.id, 'name', event.target.value)}
                                aria-label={`Назва підкатегорії ${chip.name}`}
                              />
                              <div className="flex items-center gap-1">
                                {chipDirty ? (
                                  <IconButton
                                    label={`Зберегти ${chip.name}`}
                                    paths={CHECK}
                                    disabled={busy === chip.id}
                                    onClick={() => saveRow(chip)}
                                  />
                                ) : null}
                                <IconButton
                                  label={`${chip.name}: підняти вище`}
                                  paths={ARROW_UP}
                                  disabled={chipIndex === 0 || busy === chip.id}
                                  onClick={() => move(chip, -1, chips, tile.slug)}
                                />
                                <IconButton
                                  label={`${chip.name}: опустити нижче`}
                                  paths={ARROW_DOWN}
                                  disabled={chipIndex === chips.length - 1 || busy === chip.id}
                                  onClick={() => move(chip, 1, chips, tile.slug)}
                                />
                                <IconButton
                                  label={chip.visible ? `Приховати ${chip.name}` : `Показати ${chip.name}`}
                                  paths={chip.visible ? EYE : EYE_OFF}
                                  disabled={busy === chip.id}
                                  onClick={() => toggleVisible(chip)}
                                />
                                <IconButton
                                  label={
                                    confirmId === chip.id
                                      ? 'Натисніть ще раз, щоб видалити'
                                      : `Видалити ${chip.name}`
                                  }
                                  paths={CROSS}
                                  tone="danger"
                                  armed={confirmId === chip.id}
                                  disabled={busy === chip.id}
                                  onClick={() => handleDelete(chip)}
                                />
                              </div>
                              {/* The address stays on screen at every width: a chip
                                  whose query is wrong opens an empty catalogue, and
                                  hiding the field on a phone would hide the bug with it. */}
                              <input
                                className={`${inputClass} w-full sm:w-44`}
                                value={valueOf(chip, 'query', '')}
                                onChange={(event) => setEdit(chip.id, 'query', event.target.value)}
                                placeholder="category=cars&q=седан"
                                aria-label={`Адреса підкатегорії ${chip.name}`}
                              />
                            </li>
                          )
                        })}
                      </ul>
                    ) : (
                      <p className="mt-1 text-[10px] text-text-muted">
                        Підкатегорій немає — покупець бачить лише саму плитку.
                      </p>
                    )}

                    {chipForm.parent === tile.slug ? (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <input
                          className={`${inputClass} max-w-[12rem] flex-1`}
                          value={chipForm.name}
                          onChange={(event) =>
                            setChipForm((prev) => ({ ...prev, name: event.target.value }))
                          }
                          placeholder="Назва підкатегорії"
                          aria-label="Назва нової підкатегорії"
                        />
                        <input
                          className={`${inputClass} max-w-[14rem] flex-1`}
                          value={chipForm.query}
                          onChange={(event) =>
                            setChipForm((prev) => ({ ...prev, query: event.target.value }))
                          }
                          placeholder="category=cars&q=седан"
                          aria-label="Адреса нової підкатегорії"
                        />
                        <button
                          type="button"
                          onClick={() => addChip(tile)}
                          disabled={busy === tile.id}
                          className="rounded-lg bg-primary px-2.5 py-1 text-[10px] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
                        >
                          Додати
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ol>

      {!parents.length ? (
        <p className="rounded-xl border border-dashed border-line bg-surface p-4 text-xs text-text-muted">
          Категорій немає — головна покаже вбудований набір. Додайте першу кнопкою «+ Нова категорія».
        </p>
      ) : null}
    </div>
  )
}
