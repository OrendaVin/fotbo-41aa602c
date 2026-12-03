// ── «РЕКЛАМНІ МІСЦЯ» — the working table of the tab ─────────────────────────
//
// The third answer of «Місця розміщення»: not which pages exist (that is the
// pages list) and not which categories exist (the tree), but WHICH PLACES a
// banner can already be bought into — and what state each one is in.
//
// ONE READ, ONE TRUTH. The rows come from useBannerInventory(), which is the
// same read the two lists above use: the server returns the canonical registry
// (src/lib/adSlotRegistry.js) overlaid by the owner's stored rows, and the hook
// adds the real addresses the Router knows. This panel never fetches the
// collection on its own, so the tab can never show a place twice or show a name
// the site no longer uses.
//
// WHAT THE OWNER CAN DO HERE — the four actions of the brief:
//
//   Переглянути   opens the place in full (SlotViewDialog) — page, address
//                 shape, position, reserved size, devices, state, addresses;
//   Редагувати    opens the editor (SlotEditorDialog) — name, wording, order,
//                 size, state, devices;
//   Увімкнути     returns a closed place to the site in one click;
//   Вимкнути      asks once, then stops drawing the place. Nothing is deleted:
//                 the row, its settings and the banners sold into it stay.
//
// A DISABLED PLACE IS STILL A ROW. That is the whole point of the switch: an
// advertiser's history must be readable after the place is closed, and closing
// it must be undoable in the same click.
//
// NOTHING IS FAKED. While the read is on its way the table says «Читаємо…»; if
// the read fails the panel says what failed and offers «Спробувати ще» instead
// of showing a plausible-looking list that is not the owner's. A place whose
// page no longer mounts a strip keeps its row, marked as history.

import { Fragment, useMemo, useState } from 'react'
import { create, patch } from '../../../services/api.js'
import { AD_SLOTS_COLLECTION } from '../../../data/adSlots.js'
import {
  countLabel,
  desktopSizeLabel,
  filterSlots,
  minHeightLabel,
  mobileSizeHint,
  mobileSizeLabel,
  pageOptions,
  ratioLabel,
  slotPageLabel,
} from '../../../lib/adSlotTable.js'
import { slotPageTypeOptions, slotPositionLabel } from '../../../lib/adSlotRegistry.js'
import { AdminIcon, ICONS } from '../adminNav.js'
import SlotEditorDialog, { SlotViewDialog, friendlyError } from './SlotEditorDialog.jsx'

const INPUT_DARK =
  'w-full rounded-lg border border-line-dark bg-dark px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20'

const TH =
  'whitespace-nowrap px-2.5 py-2 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter'

const CHIP = 'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition'
const CHIP_ON = 'border-gold/60 bg-gold/15 text-gold'
const CHIP_OFF = 'border-line-dark bg-graphite/60 text-pewter hover:border-gold/40 hover:text-champagne'

// Row controls, not navigation — the shared icon set carries the latter.
const PENCIL = ['M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4z', 'M13.5 6.5 17.5 10.5']
const POWER = ['M12 4v7', 'M6.6 7.4a8 8 0 1 0 10.8 0']

/** The state of a place, and the switch that changes it. */
function StatusCell({ slot, busy, onToggle }) {
  const open = slot.status === 'active'
  return (
    <div className="min-w-0">
      <button
        type="button"
        role="switch"
        aria-checked={open}
        aria-label={`${open ? 'Вимкнути' : 'Увімкнути'} місце «${slot.name}»`}
        title={
          slot.orphan
            ? 'Сторінки, яка резервувала це місце, більше немає — увімкнути його не можна, історія зберігається'
            : open
              ? 'Вимкнути місце на сайті'
              : 'Увімкнути місце на сайті'
        }
        disabled={busy || slot.orphan}
        onClick={() => onToggle(slot)}
        className={`inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border p-[2px] transition-colors disabled:cursor-wait disabled:opacity-60 ${
          open ? 'border-buy/60 bg-buy/70' : 'border-line-dark bg-graphite'
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-3 w-3 rounded-full bg-white shadow-sm transition-transform duration-200 ${
            open ? 'translate-x-[13px]' : 'translate-x-0'
          }`}
        />
      </button>

      <span
        className={`mt-1 block whitespace-nowrap text-[11px] font-semibold ${
          open ? 'text-white' : 'text-pewter'
        }`}
      >
        {open ? 'Активне' : 'Вимкнене'}
      </span>
      <span className="mt-0.5 block max-w-[15rem] text-[10px] leading-snug text-pewter">
        {slot.orphan
          ? 'сторінки більше немає — лише історія'
          : open
            ? 'показує один банер'
            : 'на сайті не показується'}
      </span>
    </div>
  )
}

export default function SlotsPanel({ inventory = null, className = '' }) {
  const [query, setQuery] = useState('')
  const [page, setPage] = useState('all')
  const [pageType, setPageType] = useState('all')
  const [editingKey, setEditingKey] = useState('')
  const [viewingKey, setViewingKey] = useState('')
  const [confirmKey, setConfirmKey] = useState('')
  const [busyKey, setBusyKey] = useState('')
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')

  const status = inventory?.status || 'loading'
  const loading = status === 'loading'
  const failed = status === 'fallback'

  const slots = useMemo(() => inventory?.slots || [], [inventory?.slots])
  const options = useMemo(() => pageOptions(slots), [slots])
  const typeOptions = useMemo(
    () => slotPageTypeOptions(slots, { all: 'Усі типи сторінок' }),
    [slots]
  )
  const shown = useMemo(
    () => filterSlots(slots, { query, page, pageType }),
    [slots, query, page, pageType]
  )

  const editing = slots.find((slot) => slot.key === editingKey) || null
  const viewing = slots.find((slot) => slot.key === viewingKey) || null
  const filtering = Boolean(query.trim()) || page !== 'all' || pageType !== 'all'

  const active = slots.filter((slot) => slot.status === 'active').length
  const closed = slots.length - active

  const reload = () => inventory?.reload?.()

  /** Save one change on a place — a PATCH of the collection the site reads. */
  const write = async (slot, changes, success) => {
    setBusyKey(slot.key)
    setSaveError('')
    setNotice('')
    try {
      try {
        await patch(AD_SLOTS_COLLECTION, slot.id, changes)
      } catch (failure) {
        // A place kept only by the page's layout has no stored row yet.
        if (!/\(404\)/.test(String(failure?.message || ''))) throw failure
        await create(AD_SLOTS_COLLECTION, { ...slot, ...changes })
      }
      setNotice(success)
      return true
    } catch (failure) {
      setSaveError(friendlyError(failure, 'Не вдалося змінити місце. Спробуйте ще раз.'))
      return false
    } finally {
      setBusyKey('')
    }
  }

  /** The switch: enabling is immediate, closing is asked once. */
  const toggle = async (slot) => {
    if (slot.status === 'active') {
      setConfirmKey(slot.key)
      setNotice('')
      return
    }
    const done = await write(
      slot,
      { status: 'active', visible: true },
      `Місце «${slot.name}» увімкнено — банер з’явиться на сайті, щойно його опублікують.`
    )
    if (done) {
      setConfirmKey('')
      reload()
    }
  }

  const disable = async (slot) => {
    const done = await write(
      slot,
      { status: 'disabled', visible: false },
      `Місце «${slot.name}» вимкнено. Налаштування та історія збережені — його можна повернути одним кліком.`
    )
    if (done) {
      setConfirmKey('')
      reload()
    }
  }

  return (
    <section
      className={`overflow-hidden rounded-xl border border-line-dark bg-dark text-white ${className}`}
    >
      {/* ── The band's own head: what these rows are, and their two figures ─ */}
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/50 to-dark px-3.5 py-2 sm:px-4">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
            Рекламні місця
          </p>
          <h3 className="mt-0.5 text-[11.5px] font-semibold leading-snug text-white">
            Місця, які вже продаються
            <span className="font-normal text-pewter">
              {' '}
              — одне місце показує один банер; назву, розмір, стан і пристрої можна змінити тут
            </span>
          </h3>
        </div>
        <p className="shrink-0 text-[10.5px] text-pewter">
          {loading ? (
            'читаємо…'
          ) : (
            <>
              <span className="text-xs font-extrabold tabular-nums text-gold">{slots.length}</span>{' '}
              {countLabel(slots.length)}
              <span className="mx-1 text-pewter/50">·</span>
              <span className="font-semibold tabular-nums text-champagne">{active}</span> активні
              <span className="mx-1 text-pewter/50">·</span>
              <span className="font-semibold tabular-nums text-pewter">{closed}</span> вимкнені
            </>
          )}
        </p>
      </div>

      {failed ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-warn/30 bg-warn/10 px-3.5 py-2 sm:px-4">
          <p className="min-w-0 flex-1 text-[10.5px] leading-snug text-champagne">
            Не вдалося прочитати рекламні місця з бази, тому список не показано — вигадувати рядки
            панель не буде. {inventory?.error || ''}
          </p>
          <button
            type="button"
            onClick={() => reload()}
            className="shrink-0 rounded-lg border border-gold/40 px-2.5 py-1 text-[10.5px] font-bold text-gold transition hover:bg-gold/10"
          >
            Спробувати ще
          </button>
        </div>
      ) : null}

      {notice ? (
        <p
          role="status"
          className="border-b border-buy/30 bg-buy/10 px-3.5 py-1.5 text-[11px] font-semibold leading-snug text-champagne sm:px-4"
        >
          {notice}
        </p>
      ) : null}

      {saveError ? (
        <p
          role="alert"
          className="border-b border-danger/40 bg-danger/15 px-3.5 py-1.5 text-[11px] font-semibold leading-snug text-white sm:px-4"
        >
          {saveError}
        </p>
      ) : null}

      {/* ── Search, the page filter, the page-type filter, the counter ────── */}
      <div className="border-b border-line-dark px-3.5 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-40">
            <span className="sr-only">Пошук рекламного місця</span>
            <AdminIcon
              paths={ICONS.search}
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pewter"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук: назва, код або розмір місця…"
              className={`${INPUT_DARK} pl-8`}
            />
          </label>

          <label className="min-w-0 basis-40">
            <span className="sr-only">Фільтр за типом сторінки</span>
            <select
              value={pageType}
              onChange={(event) => setPageType(event.target.value)}
              className={INPUT_DARK}
            >
              {typeOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.id === 'all' ? option.label : `${option.label} (${option.count})`}
                </option>
              ))}
            </select>
          </label>

          <p className="ml-auto text-[10.5px] text-pewter">
            <span className="text-xs font-extrabold tabular-nums text-champagne">
              {shown.length}
            </span>{' '}
            {countLabel(shown.length)}
            {filtering ? ' у вибірці' : ' на сайті'}
          </p>
        </div>

        <div className="table-scroll mt-2" role="group" aria-label="Фільтр місць за сторінкою">
          <div className="flex w-max items-center gap-1 pb-0.5">
            {options.map((option) => {
              const isActive = option.id === page
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setPage(option.id)}
                  aria-pressed={isActive}
                  className={`${CHIP} ${isActive ? CHIP_ON : CHIP_OFF}`}
                >
                  {option.label}
                  <span className={`tabular-nums ${isActive ? 'text-gold' : 'text-pewter/80'}`}>
                    {option.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <p className="border-b border-line-dark px-3.5 py-1.5 text-[10px] text-pewter md:hidden">
        Таблиця гортається вбік — колонки не стискаються.
      </p>

      {/* ── The table: page · place · where · desktop · mobile · state · do ── */}
      <div className="table-scroll" role="region" aria-label="Рекламні місця" tabIndex={0}>
        <table className="w-full min-w-[52rem] border-collapse">
          <caption className="sr-only">
            Рекламні місця сайту: сторінка, назва місця, розташування, розмір на комп’ютері й
            телефоні, стан, а також кнопки «Переглянути», «Редагувати» і перемикач місця
          </caption>
          <thead>
            <tr className="border-b border-line-dark bg-graphite/70">
              <th scope="col" className={TH}>
                Сторінка сайту
              </th>
              <th scope="col" className={TH}>
                Назва рекламного місця
              </th>
              <th scope="col" className={TH}>
                Розташування
              </th>
              <th scope="col" className={TH}>
                Розмір Desktop
              </th>
              <th scope="col" className={TH}>
                Розмір Mobile
              </th>
              <th scope="col" className={TH}>
                Статус
              </th>
              <th scope="col" className={TH}>
                Дія
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3.5 py-8 text-center">
                  <p className="text-xs font-semibold text-white">
                    {loading
                      ? 'Читаємо рекламні місця…'
                      : failed
                        ? 'Список не завантажився.'
                        : filtering
                          ? 'За цим запитом місць не знайдено.'
                          : 'Рекламних місць немає.'}
                  </p>
                  <p className="mt-1 text-[11px] text-pewter">
                    {loading
                      ? 'Це триває секунду.'
                      : failed
                        ? 'Натисніть «Спробувати ще» вище — панель прочитає базу ще раз.'
                        : filtering
                          ? 'Змініть назву в пошуку або оберіть іншу сторінку чи тип.'
                          : 'Місце з’являється після того, як сторінка зарезервує для нього смугу.'}
                  </p>
                  {filtering && !loading && !failed ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('')
                        setPage('all')
                        setPageType('all')
                      }}
                      className="mt-2.5 rounded-lg border border-gold/40 px-2.5 py-1 text-[11px] font-bold text-gold transition hover:bg-gold/10"
                    >
                      Показати всі місця
                    </button>
                  ) : null}
                </td>
              </tr>
            ) : null}

            {shown.map((slot) => (
              <Fragment key={slot.key}>
                <tr
                  className={`border-b border-line-dark/70 align-top transition-colors hover:bg-graphite/40 ${
                    editingKey === slot.key || viewingKey === slot.key ? 'bg-graphite/55' : ''
                  }`}
                >
                  <td className="whitespace-nowrap px-2.5 py-2 align-top">
                    <span className="block text-[11.5px] font-semibold leading-snug text-white">
                      {slotPageLabel(slot.placement)}
                    </span>
                    {/* THE ADDRESS, NOT ITS COUNT. A place covers one or several real
                        pages; the cell prints the address the site opens (the first
                        one when there are more, with «+N» beside it) and keeps the
                        full list in the tooltip. Printing `pageCount` here said
                        «адрес: 4», which is a number, not a page. */}
                    <span
                      title={
                        (slot.pageRoutes || []).join(', ') ||
                        slot.pageRoute ||
                        slot.pageTypeLabel ||
                        ''
                      }
                      className="mt-0.5 block max-w-[13rem] truncate font-mono text-[9.5px] text-pewter"
                    >
                      {(slot.pageRoutes || [])[0] || slot.pageRoute || slot.pageTypeLabel || '—'}
                    </span>
                    {(slot.pageRoutes || []).length > 1 ? (
                      <span className="mt-0.5 block text-[9.5px] tabular-nums text-pewter/80">
                        +{Math.max(slot.pageRoutes.length - 1, 1)} стор.
                      </span>
                    ) : null}
                  </td>

                  <td className="px-2.5 py-2 align-top">
                    <span className="block text-xs font-bold leading-snug text-white">
                      {slot.name}
                    </span>
                    <span className="mt-0.5 inline-block rounded border border-line-dark bg-graphite px-1.5 py-[1px] font-mono text-[9.5px] text-pewter">
                      {slot.key}
                    </span>
                  </td>

                  <td className="px-2.5 py-2 align-top">
                    <span className="block text-[11px] font-semibold leading-snug text-champagne">
                      {slotPositionLabel(slot.position)}
                    </span>
                    <span className="mt-0.5 block max-w-[20rem] text-[10.5px] leading-snug text-pewter">
                      {slot.description || '—'}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-2.5 py-2 align-top">
                    <span className="block text-[11.5px] font-semibold tabular-nums text-white">
                      {desktopSizeLabel(slot)}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-pewter">
                      макет {slot.sourceSize || '—'} · {ratioLabel(slot.ratio)}
                    </span>
                    {slot.customSize ? (
                      <span className="mt-0.5 inline-block rounded border border-gold/40 bg-gold/10 px-1 py-[1px] text-[9.5px] font-bold text-gold">
                        свій розмір
                      </span>
                    ) : minHeightLabel(slot) ? (
                      <span className="mt-0.5 block text-[10px] text-pewter">
                        {minHeightLabel(slot)}
                      </span>
                    ) : null}
                  </td>

                  <td className="px-2.5 py-2 align-top">
                    <span className="block text-[11px] font-semibold leading-snug text-white">
                      {mobileSizeLabel(slot)}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-pewter">
                      {mobileSizeHint(slot)}
                    </span>
                  </td>

                  <td className="px-2.5 py-2 align-top">
                    <StatusCell
                      slot={slot}
                      busy={busyKey === slot.key}
                      onToggle={toggle}
                    />
                  </td>

                  <td className="whitespace-nowrap px-2.5 py-2 align-top">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setViewingKey(slot.key)
                          setEditingKey('')
                          setNotice('')
                        }}
                        aria-expanded={viewingKey === slot.key}
                        title={`Переглянути місце «${slot.name}»`}
                        className="inline-flex items-center gap-1 rounded-lg border border-line-dark bg-graphite px-1.5 py-1 text-[10.5px] font-bold text-pewter transition hover:border-gold/50 hover:text-gold"
                      >
                        <AdminIcon paths={ICONS.eye} className="h-3 w-3" />
                        Переглянути
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingKey(slot.key)
                          setViewingKey('')
                          setNotice('')
                        }}
                        aria-expanded={editingKey === slot.key}
                        title={`Редагувати місце «${slot.name}»`}
                        className="inline-flex items-center gap-1 rounded-lg border border-line-dark bg-graphite px-1.5 py-1 text-[10.5px] font-bold text-champagne transition hover:border-gold/50 hover:text-gold"
                      >
                        <AdminIcon paths={PENCIL} className="h-3 w-3" />
                        Редагувати
                      </button>
                    </div>
                  </td>
                </tr>

                {confirmKey === slot.key ? (
                  <tr className="border-b border-line-dark bg-warn/10">
                    <td colSpan={7} className="px-3.5 py-2 sm:px-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-warn">
                          <AdminIcon paths={POWER} className="h-3 w-3" />
                          Вимкнути місце?
                        </span>
                        <p className="min-w-0 flex-1 text-[11px] leading-snug text-champagne">
                          «{slot.name}» зникне із сайту. Саме місце, його налаштування та історія
                          банерів залишаться в панелі — увімкнути можна одним кліком.
                        </p>
                        <button
                          type="button"
                          onClick={() => disable(slot)}
                          disabled={busyKey === slot.key}
                          className="shrink-0 rounded-lg border border-warn/50 bg-warn/15 px-2.5 py-1 text-[11px] font-bold text-champagne transition hover:bg-warn/25 disabled:cursor-wait disabled:opacity-60"
                        >
                          {busyKey === slot.key ? 'Вимикаємо…' : 'Вимкнути'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmKey('')}
                          className="shrink-0 rounded-lg border border-line-dark px-2.5 py-1 text-[11px] font-bold text-pewter transition hover:border-gold/40 hover:text-champagne"
                        >
                          Скасувати
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── What the owner controls, and what the layout does — said once ─── */}
      <p className="flex items-start gap-2 border-t border-line-dark px-3.5 py-2 text-[10.5px] leading-relaxed text-pewter">
        <AdminIcon paths={ICONS.eye} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
        <span>
          Розмір макета задаєте ви в редакторі місця — звідси його бачить рекламодавець. Ширина
          показу не може бути більшою за колонку сторінки, інакше смуга накрила б товари. На
          телефоні та сама картинка масштабується до ширини екрана з тією самою пропорцією, тому
          друге фото не потрібне; вертикальна рейка в полях існує лише на широких екранах.
        </span>
      </p>

      <SlotViewDialog
        slot={viewing}
        open={Boolean(viewing)}
        onClose={() => setViewingKey('')}
        onEdit={(slot) => {
          setViewingKey('')
          setEditingKey(slot.key)
          setNotice('')
        }}
      />

      <SlotEditorDialog
        slot={editing}
        open={Boolean(editing)}
        onClose={() => setEditingKey('')}
        onSaved={(name) => {
          setEditingKey('')
          setNotice(`Місце збережено: «${name}». Зміна вже діє на сайті.`)
          reload()
        }}
      />
    </section>
  )
}
