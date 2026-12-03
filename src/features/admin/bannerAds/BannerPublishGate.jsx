// ── WHAT THE BANNER STILL LACKS — AS A DRAFT, AND AS AN ADVERT ─────────────
//
// «Опублікувати» is one button, but a published banner is eight facts standing
// together: a name, a page, a place on that page, the place's own size, one
// picture, an address a visitor lands on, a period, and the money behind it.
// When one of them is missing the server refuses — and the refusal has to be
// READABLE, or the owner is left pressing the button and hunting a form of
// eight steps for the field that is wrong.
//
// TWO THRESHOLDS, NOT ONE. The form has TWO buttons, and they ask for different
// things: «Зберегти чернетку» works without a picture, a link or dates — but the
// validator still demands a name, a page and a place, because a banner with none
// of the three cannot even be stored. So the strip is split in two:
//
//   «не збережеться навіть як чернетка»  the rows that block BOTH buttons;
//   «бракує лише для публікації»         the rows that only the gold button needs.
//
// Telling the owner «чернетку можна зберегти з будь-яким набором полів» beside a
// red cross — which is what a single list used to do — sends him to a refusal he
// was promised would not come. The split is read from `blocksDraft`, which is
// the validator run in draft mode, so it cannot drift from the save.
//
// A READY BANNER IS NOT A PUBLISHED ONE. Passing the gate proves the banner is
// FIT to be shown; it puts nothing on a page. The strip therefore offers the
// honest next move — «Позначити готовим», which writes the verdict into the row
// and leaves the site untouched — and says in the same breath that the
// publication itself is the gold button below. Whether that move is legal comes
// from `bannerAvailableActions()` (src/lib/bannerSchedule.js), the same rule the
// state strip and the list use, so a page never shows a button the server would
// refuse.
//
// THE STRIP IS QUIET WHEN THERE IS NOTHING TO SAY. A banner that is ready shows
// one line — «усе на місці, 8 з 8» — and can be opened to read the eight facts
// it stands on. One that is not ready opens itself, because that is the moment
// the owner needs it.

import { useState } from 'react'
import { bannerAvailableActions, bannerStatus } from '../../../lib/bannerSchedule.js'
import {
  BTN_GHOST,
  CHIP_GOLD,
  CHIP_QUIET,
  EYEBROW,
  HEAD_HINT,
  HEAD_TITLE,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
} from './bannerAdsUi.js'

/** The tick and the cross — type, not an emoji font. */
function Mark({ ok }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-[1px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full text-[9px] font-black leading-none text-white ${
        ok ? 'bg-buy/40' : 'bg-danger/60'
      }`}
    >
      {ok ? '✓' : '✕'}
    </span>
  )
}

/** One requirement: its name, the value it holds now, and what is wrong. */
function GateRow({ row }) {
  return (
    <li
      data-check={row.key}
      className={`flex items-start gap-1.5 rounded-lg border px-2 py-1 ${
        row.ok ? 'border-line-dark bg-graphite/40' : 'border-danger/45 bg-danger/12'
      }`}
    >
      <Mark ok={row.ok} />
      <div className="min-w-0">
        <p className="text-[9px] font-extrabold uppercase tracking-[0.13em] text-pewter">{row.label}</p>
        <p
          title={row.value}
          className={`truncate text-[10.5px] font-semibold leading-snug ${
            row.ok ? 'text-white/90' : 'text-white'
          }`}
        >
          {row.value}
        </p>
        {/* The refusal is champagne, not red: on the obsidian shell a small red
            sentence is unreadable, and the row's own red frame already says
            «here». Every other signal in the panel works the same way. */}
        {row.message ? (
          <p className="text-[10px] font-semibold leading-snug text-champagne">{row.message}</p>
        ) : row.hint ? (
          <p className="text-[10px] leading-snug text-pewter/90">{row.hint}</p>
        ) : null}
      </div>
    </li>
  )
}

/** A named group of rows, so both thresholds are legible at a glance. */
function GateGroup({ id, title, note, rows }) {
  if (!rows.length) return null
  return (
    <div className="space-y-1" data-group={id}>
      <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-champagne">{title}</p>
      <ul className="grid gap-1 sm:grid-cols-2">
        {rows.map((row) => (
          <GateRow key={row.id} row={row} />
        ))}
      </ul>
      {note ? <p className="text-[10px] leading-snug text-pewter">{note}</p> : null}
    </div>
  )
}

/** «8 з 8» — the one number the strip is built around. */
const CountChip = ({ checklist, ready }) => (
  <span className={ready ? CHIP_GOLD : CHIP_QUIET} title="Скільки з обов’язкових умов виконано">
    {checklist.done} з {checklist.required}
  </span>
)

/**
 * The gate.
 *
 * `checklist` comes from `publishChecklist()`; nothing is computed here, so the
 * strip a test renders is the strip the owner reads. `banner` is the STORED row
 * (null for a banner that has not been saved yet), and it decides one thing
 * only: whether «Позначити готовим» may be offered at all.
 */
export default function BannerPublishGate({
  checklist = null,
  saving = false,
  banner = null,
  now = Date.now(),
  preparing = false,
  onPrepare,
}) {
  const [open, setOpen] = useState(false)
  if (!checklist || !Array.isArray(checklist.rows) || !checklist.rows.length) return null

  const ready = Boolean(checklist.ready)
  const draftReady = Boolean(checklist.draftReady)
  const shown = ready && !open ? [] : checklist.rows
  // The two thresholds, split by the validator's own answer.
  const draftBlockers = shown.filter((row) => row.blocksDraft)
  const publishOnly = shown.filter((row) => !row.blocksDraft)
  const justSaved = saving

  const status = banner ? bannerStatus(banner, now) : ''
  // Legality is the library's, never this file's: a banner in the archive, on
  // pause or already on the site has no «готовий» move to make.
  const canPrepare =
    Boolean(banner?.id) &&
    ready &&
    !preparing &&
    !saving &&
    bannerAvailableActions(banner, now).includes('prepare')
  const wasPrepared = status === 'ready'
  const onSite = status === 'active' || status === 'scheduled'

  return (
    <section className={PANEL} aria-label="Готовність банера до публікації">
      <header className={`${PANEL_HEAD} items-center`}>
        <div className="min-w-0">
          <p className={EYEBROW}>Перед публікацією</p>
          <h3 className={HEAD_TITLE}>
            {justSaved
              ? 'Зберігаємо…'
              : ready
                ? 'Банер готовий до публікації'
                : 'Банер ще не готовий до публікації'}
          </h3>
          <p className={HEAD_HINT}>
            {ready ? checklist.summary : draftReady ? checklist.summary : checklist.draftSummary}
            {/* The one thing a green checklist must never imply: that the strip
                is already on a page. */}
            {ready && !onSite ? ' На сайті його ще немає — показ почнеться з кнопки «Опублікувати».' : null}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
          {/* «7 з 7» counts the obligatory facts; the second chip answers the
              other button — can this be kept as a draft right now? */}
          {!ready && draftReady ? (
            <span className={CHIP_QUIET} title="Чернетку можна зберегти просто зараз">
              Чернетку — можна
            </span>
          ) : null}
          {wasPrepared ? (
            <span className={CHIP_GOLD} title="Стан записано в картку банера — на сайт це його не виводить">
              Позначено готовим
            </span>
          ) : null}
          <CountChip checklist={checklist} ready={ready} />
          {canPrepare ? (
            <button
              type="button"
              onClick={() => onPrepare?.()}
              className={BTN_GHOST}
              title="Перевірити умови ще раз на сервері й записати стан «Готовий до публікації». На сайті банер не з’явиться."
            >
              Позначити готовим
            </button>
          ) : null}
          {preparing ? (
            <span className="rounded-lg border border-line-dark px-2 py-1 text-[10px] font-bold text-pewter">
              Перевіряємо…
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            className="rounded-lg border border-line-dark px-2 py-1 text-[10px] font-bold text-pewter transition-colors hover:border-gold/40 hover:text-champagne"
          >
            {open ? 'Згорнути' : ready ? 'Показати пункти' : 'Усі пункти'}
          </button>
        </div>
      </header>

      {shown.length ? (
        <div className={`${PANEL_BODY} space-y-2`}>
          {/* The rows that stop even «Зберегти чернетку» — first, because they
              are the ones the owner has to fix before anything is stored. */}
          <GateGroup
            id="draft"
            title="Не збережеться навіть як чернетка"
            note="Назва, сторінка й місце потрібні завжди: без них банер не має ні адреси, ні полиці."
            rows={draftBlockers}
          />
          <GateGroup
            id="publish"
            title={draftReady ? 'Бракує лише для публікації' : 'Також бракує для публікації'}
            note={
              draftReady
                ? 'Чернетку вже можна зберегти — ці пункти потрібні, щоб банер вийшов на сайт.'
                : 'Кожен пункт названий словами валідатора — виправте його у своєму полі форми.'
            }
            rows={publishOnly}
          />
        </div>
      ) : null}
    </section>
  )
}
