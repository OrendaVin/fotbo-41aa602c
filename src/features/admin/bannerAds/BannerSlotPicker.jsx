// ── STEP 02 · WHICH PLACE ON THAT PAGE ─────────────────────────────────────
//
// A banner is sold to a PLACE ON A PAGE, so the second question of the form —
// «Рекламне місце» — is asked only after the page is known, and is answered from
// that page's own places and no others. The list comes from `slotsForPage()`
// (src/lib/bannerSchedule.js), the same function the server validates the save
// with: what is offered here is exactly what it will accept, so the form can
// never talk the owner into a strip the page will not draw.
//
// THREE STATES, ALL OF THEM SAID OUT LOUD
//
//   no page yet    the field is not a list at all: it is a DISABLED field with
//                  the reason written under it. Offering places before the page
//                  would be offering a choice that cannot be saved;
//   page, places   one compact row per place — its name, where it sits on the
//                  page, the page it belongs to and the three real sizes;
//   page, none     a sentence: «на цій сторінці ще немає рекламних місць», plus
//                  the fact that a place appears here by itself as soon as the
//                  page starts drawing a strip.
//
// TWO KINDS OF ROW, BOTH HONEST
//
//   drawable   the page really mounts a strip for this key → the owner may
//              choose it. Each row prints the three real sizes (computer,
//              tablet, phone) from src/lib/bannerSize.js, so the deal is visible
//              before the picture is uploaded;
//   undrawn    the place exists in the registry but no page draws it (the gutter
//              rail today). It is LISTED at the bottom with the reason and
//              cannot be chosen: selling a place that draws nothing would take
//              money for an advertisement that never appears.
//
// A place the owner switched off is selectable but marked. A place that already
// draws somebody's banner is marked too, and the row says who — «чому мого
// банера не видно?» must never be answered a week later by a support message.
//
// THE PAGE RESET IS NOT DONE HERE. When the page changes, the form
// (BannerFormPanel → choosePage) keeps the chosen place only if it still stands
// on the new page, and clears it otherwise; the server refuses a foreign place
// anyway (validateBannerDraft → «Це місце не стоїть на вибраній сторінці»).
// This picker shows what that rule produced, and clears its own search when the
// page changes so a query typed for one page never hides the rows of the next.

import { useEffect, useId, useMemo, useState } from 'react'
import { AdminIcon, ICONS } from '../adminNav.js'
import {
  CHIP_GOLD,
  CHIP_OFF,
  CHIP_QUIET,
  ERROR_TEXT,
  EYEBROW,
  FIELD,
  HEAD_HINT,
  HEAD_TITLE,
  HINT,
  LABEL,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  ROW_OFF,
  ROW_ON,
  WARN_TEXT,
} from './bannerAdsUi.js'
import { boxesOfSlot, devicesOfSlot, placeGroups, slotIsOff } from './bannerFormDraft.js'
import { DEVICE_KEYS, DEVICE_LABELS, sizeLabel } from '../../../lib/bannerSize.js'
import { placeTakenMessage } from '../../../lib/bannerSchedule.js'

const text = (value) => String(value ?? '').trim()

/** «Desktop 1240 × 207 px» — the three screens of one place, as chips. */
function SizeChips({ slot }) {
  const boxes = boxesOfSlot(slot)
  const devices = devicesOfSlot(slot)
  return (
    <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0">
      {DEVICE_KEYS.map((device) => {
        const on = device === 'tablet' ? devices.desktop : devices[device]
        const box = boxes[device]
        return (
          <span
            key={device}
            className={`font-mono text-[9.5px] ${on ? 'text-pewter' : 'text-pewter/45 line-through'}`}
            title={on ? 'Показується на цьому екрані' : 'Вимкнено в налаштуваннях місця'}
          >
            {DEVICE_LABELS[device]} {box ? sizeLabel(box) : '—'}
          </span>
        )
      })}
    </span>
  )
}

/**
 * Does this place answer the search? Name, position, key — the three things it
 * is called by. Exported so a check script can ask the same question the field
 * asks, instead of describing a second set of search rules.
 */
export function matchesQuery(slot, query) {
  const wanted = text(query).toLowerCase()
  if (!wanted) return true
  const haystack = [slot?.name, slot?.positionLabel, slot?.position, slot?.key]
    .map((value) => text(value).toLowerCase())
    .join(' ')
  // Several words narrow rather than widen, like every other search in the panel.
  return wanted.split(/\s+/).every((word) => haystack.includes(word))
}

export default function BannerSlotPicker({
  slots = [],
  draft = {},
  onSelect,
  error = '',
  warning = '',
  occupied = {},
  disabled = false,
  pageSummary = null,
}) {
  const searchId = useId()
  const listId = useId()
  const { drawn, undrawn } = placeGroups(slots, draft)
  const chosenKey = text(draft?.slotKey)
  const chosen = drawn.find((slot) => String(slot.key) === chosenKey) || null
  const hasPage = Boolean(text(draft?.pageType))

  // The page the chosen place belongs to, in one line: «Каталог · Одяг · Кросівки».
  const pageLine = text(pageSummary?.label) || text(draft?.pagePath)

  const [query, setQuery] = useState('')
  // A search typed for one page must not hide the rows of the next one.
  const pageKey = `${text(draft?.pageId)}|${text(draft?.pageType)}|${text(draft?.pagePath)}`
  useEffect(() => {
    setQuery('')
  }, [pageKey])

  const rows = useMemo(() => drawn.filter((slot) => matchesQuery(slot, query)), [drawn, query])
  // Search only where there is something to search: two rows are read at a glance.
  const showSearch = drawn.length >= 3

  // The place is stored, the page is chosen, and yet that place is not among the
  // ones this page offers — a key that was withdrawn from the page it used to
  // draw on. The saved value is kept (nothing is deleted) and said out loud,
  // instead of the list silently showing nothing chosen.
  const stale = Boolean(chosenKey) && hasPage && !chosen && drawn.length > 0

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 02 · Рекламне місце</p>
          <h3 className={HEAD_TITLE}>Точка на сторінці</h3>
          <p className={HEAD_HINT}>
            Місця, які сторінка справді малює. Показані лише ті, що належать обраній сторінці.
          </p>
        </div>
        {hasPage ? (
          <p className="shrink-0 text-[10px] tabular-nums text-pewter">
            <span className="font-extrabold text-white">{drawn.length}</span> на сторінці
          </p>
        ) : null}
      </header>

      <div className={PANEL_BODY}>
        {/* ── Nothing to choose yet: the field is THERE, and it is closed ── */}
        {!hasPage ? (
          <div>
            <label htmlFor={searchId} className={LABEL}>
              Рекламне місце
            </label>
            <input
              id={searchId}
              type="text"
              disabled
              readOnly
              value=""
              placeholder="Спершу оберіть сторінку вище"
              className={`${FIELD} cursor-not-allowed`}
            />
            <p className={HINT}>
              Місце належить сторінці: у каталозі — смуги над товарами, в оголошенні — під описом.
              Щойно сторінку обрано, тут з’являться лише її позиції.
            </p>
          </div>
        ) : null}

        {hasPage && !drawn.length ? (
          <p className={NOTE_TEXT}>
            На цій сторінці ще немає рекламних місць. Нова позиція з’являється тут автоматично, коли
            сторінка починає малювати смугу.
          </p>
        ) : null}

        {/* ── The field itself: one search line, then the page's own places ── */}
        {drawn.length ? (
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2">
              <label htmlFor={searchId} className={LABEL}>
                Рекламне місце
              </label>
              {pageLine ? (
                <p className="mb-0.5 min-w-0 truncate text-[10px] text-pewter" title={pageLine}>
                  Сторінка: <span className="font-semibold text-champagne">{pageLine}</span>
                </p>
              ) : null}
            </div>

            {showSearch ? (
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-pewter"
                >
                  <AdminIcon paths={ICONS.search} className="h-3 w-3" />
                </span>
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  disabled={disabled}
                  placeholder={`Пошук серед ${drawn.length} місць цієї сторінки`}
                  className={`${FIELD} pl-7`}
                  aria-controls={listId}
                />
              </div>
            ) : null}

            <ul
              id={listId}
              role="radiogroup"
              aria-label="Рекламні місця обраної сторінки"
              className={`${showSearch ? 'mt-1.5' : ''} overflow-hidden rounded-lg border border-line-dark bg-graphite/30`}
            >
              {rows.map((slot) => {
                const active = String(slot.key) === chosenKey
                const off = slotIsOff(slot)
                const holder = occupied[slot.key] || null
                const where = text(slot.positionLabel) || text(slot.position) || 'на сторінці'
                return (
                  <li key={slot.key} className="border-b border-line-dark/50 last:border-b-0">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onSelect?.(slot.key)}
                      disabled={disabled}
                      className={active ? ROW_ON : ROW_OFF}
                    >
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-[2px] bg-gradient-to-b from-gold to-primary"
                        />
                      ) : null}
                      <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                        <span
                          className={`min-w-0 flex-1 truncate text-[11.5px] font-semibold ${
                            active ? 'text-champagne' : 'text-white'
                          }`}
                        >
                          {slot.name}
                        </span>
                        {off ? <span className={CHIP_OFF}>вимкнене</span> : null}
                        {holder ? (
                          <span
                            className={CHIP_OFF}
                            title={`Зараз у цьому місці показується банер «${text(
                              holder.title
                            ) || 'без назви'}». В одному місці показується лише один банер.`}
                          >
                            зайняте
                          </span>
                        ) : null}
                        <span className={CHIP_QUIET}>{where}</span>
                      </span>
                      {/* The place answers the THREE questions of the brief on its
                          own row: what it is called (above), where it sits (the
                          chip) and which page it belongs to (here) — plus the
                          sizes the site will draw it at. */}
                      <span className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 text-[9.5px] leading-snug text-pewter/80">
                        {pageLine ? (
                          <span className="min-w-0 max-w-[58%] truncate" title={pageLine}>
                            {pageLine}
                          </span>
                        ) : null}
                        {pageLine ? (
                          <span aria-hidden="true" className="text-gold/60">
                            ·
                          </span>
                        ) : null}
                        <SizeChips slot={slot} />
                      </span>
                      {holder ? (
                        <span className="mt-0.5 block truncate text-[9.5px] leading-snug text-pewter/80">
                          зараз тут: {text(holder.title) || 'банер без назви'}
                        </span>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>

            {!rows.length ? (
              <p className={NOTE_TEXT}>
                За запитом «{query}» нічого не знайдено серед {drawn.length} місць цієї сторінки.
              </p>
            ) : null}

            {showSearch && rows.length && rows.length !== drawn.length ? (
              <p className={HINT}>
                Показано {rows.length} із {drawn.length} — {query ? 'звузьте або очистьте пошук' : ''}
              </p>
            ) : null}
          </div>
        ) : null}

        {stale ? (
          <p className={WARN_TEXT}>
            Збережене місце «{text(draft?.slotKey)}» більше не пропонується на цій сторінці. Оберіть
            інше — банер не збережеться, доки місце не належить обраній сторінці.
          </p>
        ) : null}

        {error ? <p className={ERROR_TEXT}>{error}</p> : null}
        {warning ? <p className={WARN_TEXT}>{warning}</p> : null}

        {chosen && slotIsOff(chosen) ? (
          <p className={WARN_TEXT}>
            Це місце вимкнене в панелі: банер збережеться, але з’явиться на сайті після того, як ви
            ввімкнете місце у вкладці «Місця розміщення».
          </p>
        ) : null}

        {/* The chosen place already draws somebody's banner on these pages — one
            strip, one advert, so the owner hears it before he uploads anything. */}
        {chosen && occupied[chosen.key] && !warning ? (
          <p className={WARN_TEXT}>{placeTakenMessage(occupied[chosen.key])}</p>
        ) : null}

        {chosen ? (
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-1.5 text-[10px] text-pewter">
            <span className={CHIP_GOLD}>обрано</span>
            <span className="font-semibold text-white">{chosen.name}</span>
            <span>· {text(chosen.positionLabel) || text(chosen.position) || 'на сторінці'}</span>
            {pageLine ? <span className="truncate">· {pageLine}</span> : null}
          </p>
        ) : null}

        {undrawn.length ? (
          <p className={`${NOTE_TEXT} mt-1.5`}>
            <span className="font-bold text-champagne">Не показано: </span>
            {undrawn.map((slot) => slot.name).join(' · ')} — місце є в реєстрі, але жодна сторінка його
            поки не малює, тож банер тут не з’явився б.
          </p>
        ) : null}
      </div>
    </section>
  )
}
