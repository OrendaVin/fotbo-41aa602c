// ── STEP 01 · WHICH PAGE DOES THIS BANNER STAND ON ─────────────────────────
//
// A banner is sold to a page, so the first question the form asks is the page.
// This picker answers it from the ONE list the site already publishes about
// itself (src/lib/sitePages.js — built from the Router's own routes and the
// catalog's own categories), so it can never show an address the site does not
// open, and a page added tomorrow is offered here with no change to this file.
//
// TWO STATES, BECAUSE THE QUESTION IS ANSWERED ONCE
//
//   nothing chosen   the field is open: a search box, a type filter and the
//                    list, because the list IS the question;
//   a page chosen    the field is ONE compact row — branch, name, type, address
//                    and «Змінити». The form keeps its shape instead of
//                    carrying 137 rows it no longer needs, and the owner still
//                    sees exactly what he picked.
//
// WHAT IT PRINTS FOR A CHOSEN PAGE, and why each line is there:
//
//   branch        «Каталог · Одяг» above «Кросівки» — the requirement of the
//                 brief: a category shows its full name AND the section it
//                 belongs to. The branch is read off the ADDRESSES (see
//                 pagePickerIndex.js), not guessed from a title;
//   type          «Категорії» / «Оголошення» / «Службові» — what kind of page
//                 this is, in the panel's vocabulary;
//   address       the route the site really opens, because that is what the
//                 advertiser was promised;
//   state         «реклами немає» for a cart, a checkout or somebody's account.
//                 Such a page is LISTED and cannot be chosen — hiding it would
//                 make the site look smaller than it is;
//   note          one sentence, only where a page needs one.
//
// KEYBOARD. The search field drives the list: ↓ / ↑ walk the results, Enter
// chooses, Esc collapses a chosen page (or clears the search). Every row is a
// `role="option"`, so a screen reader announces the same list the eye sees.
//
// It is a controlled component: it holds its own query, filter and open state
// (screen state, not data) and hands the chosen page — the registry record
// itself — up with `onSelect`. Nothing here writes.

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { AdminIcon, ICONS } from '../adminNav.js'
import {
  CHIP_GOLD,
  CHIP_OFF,
  CHIP_QUIET,
  ERROR_TEXT,
  FIELD,
  HINT,
  LABEL,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  EYEBROW,
  HEAD_TITLE,
  HEAD_HINT,
  ROW_CLOSED,
  ROW_OFF,
  ROW_ON,
  BTN_GHOST,
} from './bannerAdsUi.js'
import {
  buildPagePickerIndex,
  filterPickerOptions,
  optionOfPage,
  pickerSummary,
} from './pagePickerIndex.js'
import { pagesCountLabel } from '../../../lib/sitePages.js'

/** How many rows the list draws at once — a filter, not a page of results. */
const VISIBLE_ROWS = 60

export default function BannerPagePicker({
  pages = [],
  page = null,
  onSelect,
  error = '',
  disabled = false,
}) {
  const index = useMemo(() => buildPagePickerIndex(pages), [pages])
  const chosen = useMemo(() => optionOfPage(index, page), [index, page])

  const [query, setQuery] = useState('')
  const [type, setType] = useState('all')
  // How many rows of the found list are drawn. The site has more pages than a
  // screen should hold, so the list starts short and grows on demand — a search
  // narrows it instead, and both are honest about what is hidden.
  const [limit, setLimit] = useState(VISIBLE_ROWS)
  // Open when the question is unanswered; collapsed once it is.
  const [open, setOpen] = useState(!page)
  // Which row Enter would choose — the keyboard's own cursor, never saved.
  const [active, setActive] = useState(-1)

  const listId = useId()
  const searchId = useId()
  const typeId = useId()
  const listRef = useRef(null)

  const rows = useMemo(
    () => filterPickerOptions(index.options, { query, type }),
    [index, query, type]
  )
  const shown = rows.slice(0, Math.max(VISIBLE_ROWS, limit))
  const hidden = rows.length - shown.length
  const filtering = Boolean(query.trim()) || type !== 'all'
  const counts = pickerSummary(index, rows)
  const collapsed = Boolean(chosen) && !open

  // A page that arrives from outside — an existing banner opening in the form —
  // answers the question, so the field becomes compact. A page the owner is
  // still looking for does not: `open` is his own decision until he picks.
  const lastChosen = useRef(chosen?.id || '')
  useEffect(() => {
    const id = chosen?.id || ''
    if (id && id !== lastChosen.current) setOpen(false)
    lastChosen.current = id
  }, [chosen])

  const choose = useCallback(
    (option) => {
      if (!option || !option.adEnabled) return
      onSelect?.(option.raw)
      setOpen(false)
      setActive(-1)
    },
    [onSelect]
  )

  const step = useCallback(
    (delta) => {
      if (!shown.length) return
      setActive((current) => {
        const from = current < 0 ? (delta > 0 ? -1 : shown.length) : current
        const next = Math.min(shown.length - 1, Math.max(0, from + delta))
        const node = listRef.current?.querySelector(`[data-row="${next}"]`)
        if (node && typeof node.scrollIntoView === 'function') {
          node.scrollIntoView({ block: 'nearest' })
        }
        return next
      })
    },
    [shown]
  )

  const onKeyDown = (event) => {
    if (disabled) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      step(1)
      return
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault()
      step(-1)
      return
    }
    if (event.key === 'Enter') {
      if (active < 0) return
      event.preventDefault()
      choose(shown[active])
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      if (chosen) setOpen(false)
      else {
        setQuery('')
        setActive(-1)
      }
    }
  }

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 01 · Сторінка розміщення</p>
          <h3 className={HEAD_TITLE}>Де стоїть банер</h3>
          <p className={HEAD_HINT}>
            Усі публічні сторінки сайту — з маршрутів і категорій каталогу. Оберіть одну: далі
            побачите лише її рекламні місця.
          </p>
        </div>
        <p className="shrink-0 text-[10px] tabular-nums text-pewter">
          <span className="font-extrabold text-white">{index.total}</span>{' '}
          {pagesCountLabel(index.total)}
        </p>
      </header>

      <div className={PANEL_BODY}>
        {error ? <p className={ERROR_TEXT}>{error}</p> : null}

        {/* ── Answered: one compact row ────────────────────────────────────── */}
        {collapsed ? (
          <div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              disabled={disabled}
              aria-expanded="false"
              className="w-full rounded-lg border border-gold/35 bg-gold/[0.07] px-2.5 py-1.5 text-left transition-colors hover:border-gold/60 disabled:opacity-60"
            >
              {chosen.branch.length ? (
                <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-champagne">
                  {chosen.crumb}
                </span>
              ) : null}
              <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="min-w-0 truncate text-xs font-extrabold text-white">
                  {chosen.own}
                </span>
                <span className={chosen.adEnabled ? CHIP_GOLD : CHIP_OFF}>{chosen.typeLabel}</span>
                <span className="ml-auto shrink-0 text-[10px] font-extrabold uppercase tracking-[0.1em] text-champagne">
                  Змінити
                </span>
              </span>
              <span className="mt-0.5 block truncate font-mono text-[9.5px] text-pewter">
                {chosen.path}
              </span>
            </button>
            {chosen.note ? <p className={NOTE_TEXT}>{chosen.note}</p> : null}
            {!chosen.adEnabled ? (
              <p className={NOTE_TEXT}>
                Реклами на цій сторінці немає — банер тут не показується. Оберіть іншу сторінку.
              </p>
            ) : null}
          </div>
        ) : null}

        {/* ── Unanswered: search, filter and the list ──────────────────────── */}
        {!collapsed ? (
          <>
            <div className="grid gap-1.5 sm:grid-cols-[minmax(0,1fr)_9.5rem]">
              <div>
                <label htmlFor={searchId} className={LABEL}>
                  Пошук за назвою
                </label>
                <div className="relative">
                  <AdminIcon
                    paths={ICONS.search}
                    className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-pewter"
                  />
                  <input
                    id={searchId}
                    type="search"
                    role="combobox"
                    aria-expanded="true"
                    aria-controls={listId}
                    aria-autocomplete="list"
                    aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value)
                      setLimit(VISIBLE_ROWS)
                      setActive(-1)
                    }}
                    onKeyDown={onKeyDown}
                    disabled={disabled}
                    placeholder="Наприклад: бокси, оголошення, продавці"
                    className={`${FIELD} pl-7`}
                  />
                </div>
              </div>
              <div>
                <label htmlFor={typeId} className={LABEL}>
                  Тип сторінки
                </label>
                <select
                  id={typeId}
                  value={type}
                  onChange={(event) => {
                    setType(event.target.value)
                    setLimit(VISIBLE_ROWS)
                    setActive(-1)
                  }}
                  disabled={disabled}
                  className={FIELD}
                >
                  {index.types.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label} · {option.count}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!chosen ? (
              <p className={`${HINT} mt-2`}>
                Сторінку ще не обрано — рекламні місця з’являться після вибору.
              </p>
            ) : null}

            <div className="mt-2 overflow-hidden rounded-lg border border-line-dark bg-graphite/30">
              <div
                ref={listRef}
                id={listId}
                role="listbox"
                aria-label="Сторінки сайту"
                tabIndex={0}
                onKeyDown={onKeyDown}
                className="table-scroll max-h-56 overflow-y-auto"
              >
                <ul className="divide-y divide-line-dark/40">
                  {shown.map((option, i) => {
                    const isChosen = Boolean(chosen) && option.id === chosen.id
                    const closed = !option.adEnabled
                    const isActive = i === active
                    return (
                      <li
                        key={option.id}
                        data-row={i}
                        id={`${listId}-${i}`}
                        role="option"
                        aria-selected={isChosen}
                        aria-disabled={closed || undefined}
                        onMouseEnter={() => setActive(i)}
                        onClick={() => choose(option)}
                        title={closed ? 'Службова сторінка — реклама тут не показується' : option.path}
                        className={[
                          closed
                            ? ROW_CLOSED
                            : isChosen
                              ? ROW_ON
                              : `${ROW_OFF} cursor-pointer`,
                          isActive && !isChosen && !closed ? 'bg-graphite/70' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {isChosen ? (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-gold to-primary"
                          />
                        ) : null}
                        <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                          {option.branch.length ? (
                            <span className="min-w-0 text-[10px] font-bold uppercase tracking-[0.08em] text-pewter">
                              {option.crumb} ·
                            </span>
                          ) : null}
                          <span
                            className={`min-w-0 flex-1 truncate text-[11.5px] font-semibold ${
                              isChosen ? 'text-champagne' : 'text-white'
                            }`}
                          >
                            {option.own}
                          </span>
                          <span className={closed ? CHIP_OFF : CHIP_QUIET}>{option.typeLabel}</span>
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0">
                          <span className="truncate font-mono text-[9.5px] text-pewter/80">
                            {option.path}
                          </span>
                          {closed ? (
                            <span className="text-[9.5px] font-bold uppercase tracking-[0.08em] text-pewter/70">
                              реклами немає
                            </span>
                          ) : null}
                        </span>
                      </li>
                    )
                  })}
                </ul>

                {!shown.length ? (
                  <p className="px-3 py-4 text-center text-[11px] text-pewter">
                    Нічого не знайдено. Спробуйте інше слово або зніміть фільтр.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="mt-1 flex flex-wrap items-center justify-between gap-1.5">
              <p className={HINT}>
                {filtering
                  ? `Знайдено ${counts.shown} ${pagesCountLabel(counts.shown)}`
                  : `Сторінок у списку: ${counts.total}`}
                {hidden > 0 ? ` · показано ${shown.length}` : ''}
                {counts.closed > 0 ? ` · ${counts.closed} без реклами` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                {hidden > 0 ? (
                  <button
                    type="button"
                    onClick={() => setLimit((value) => Math.max(VISIBLE_ROWS, value) + VISIBLE_ROWS)}
                    disabled={disabled}
                    className={BTN_GHOST}
                  >
                    Показати ще {Math.min(VISIBLE_ROWS, hidden)}
                  </button>
                ) : null}
                {chosen ? (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    disabled={disabled}
                    className={BTN_GHOST}
                  >
                    Згорнути
                  </button>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </section>
  )
}
