// ── THE BANNER'S OWN STATE, IN ONE COMPACT STRIP ───────────────────────────
//
// «Активний» · «Призупинити» · «Зняти» · «Історія змін» — the moves the owner
// can make to the banner they are editing, printed beside the fields they are
// editing. The same moves stand on the row in the list, and both read them from
// one place (`bannerRowActions` → `bannerAvailableActions` in
// src/lib/bannerSchedule.js), so the panel can never offer a move in the form
// that the list hides, or a move the server would refuse.
//
// SEVEN WORDS, ONE PILL. The state of a row is read from `bannerListLiveStatus()`
// — the paid-aware derivation of src/lib/bannerLifecycle.js, the same one the
// background scheduler records its transitions from — and painted by its tone:
// green while it runs, gold while it waits (a date, or the owner's own «готовий»),
// amber when paused, the restrained red of the panel when it is over or taken
// down. The pill is the one place in the form where a colour means a state, so it
// takes the tone seriously: a red pill beside «Готовий до публікації» would undo
// the whole vocabulary faster than any sentence could rebuild it.
//
// THE SECOND LINE IS THE CLOCK (part 7.4). Since the site starts and finishes
// campaigns without anybody opening the panel, the owner needs one sentence about
// what the automation will do with THIS banner and when: «Показ завершиться 08
// груд. 2026, 09:00 · за 3 дні», «Автоматика не запустить показ: оплату не
// підтверджено», «Чернетка: автоматика не чіпає банер». It is drawn only when
// the server sent a `lifecycle` block, so a bare row (and every check script that
// renders one) looks exactly as it did before.
//
// AND ONE BUTTON. «Перевірити строки зараз» runs the same tick the server runs
// every minute (`POST /api/banner-lifecycle/tick`): the owner does not have to
// wait for the next minute to see a date take effect, and pressing it twice
// starts nothing twice — the engine's own markers decide.
//
// WHY A SEPARATE FILE. It is the one part of the form that can be RENDERED with a
// real banner without a server: `scripts/banner-form-ui-check.mjs` draws it for
// each state and reads the buttons off the markup. A strip that lives half inside
// a 900-line panel cannot be checked that way, and an unrendered strip is a strip
// nobody has looked at.
//
// IT PRINTS WHAT IT IS TOLD. No fetching, no dates computed twice, no opinion
// about who may do what: `banner` in, buttons out, `onMove(meta)` / `onTick()` up.
//
// A NEW BANNER HAS NO STRIP. Before the first save there is no state to change
// and nothing to read in a log, so the bar renders nothing at all — an empty band
// with two grey buttons would be a promise the panel cannot keep yet.

import { BTN_GHOST, EYEBROW } from './bannerAdsUi.js'
import {
  actionMeta,
  bannerAutomationNote,
  bannerRowActions,
  bannerRowSafeActions,
  bannerRowState,
} from './bannerStatusActions.js'
import { bannerStatusLabel, formatMoment } from '../../../lib/bannerSchedule.js'

/**
 * The pill's paint, per tone — the dark shell's own palette, never a Tailwind
 * ramp, so a state's colour in the form matches the one in the list.
 */
const PILL = {
  buy: 'border-buy/50 bg-buy/15 text-white',
  gold: 'border-gold/45 bg-gold/10 text-champagne',
  warn: 'border-warn/50 bg-warn/15 text-champagne',
  danger: 'border-danger/50 bg-danger/15 text-white',
  neutral: 'border-line-dark bg-graphite text-pewter',
}

/** The little dot in front of the automation sentence, coloured by its tone. */
const DOT = {
  buy: 'bg-buy',
  gold: 'bg-gold',
  warn: 'bg-warn',
  danger: 'bg-danger',
  neutral: 'bg-pewter',
}

/** The sentence under the schedule: what the state means for the owner NOW. */
function stateNote(banner, state) {
  const readiness = banner?.readiness || null
  if (state.status === 'ready') {
    const at = String(banner?.preparedAt || '').trim()
    const when = at ? `перевірено ${formatMoment(at)}` : 'перевірено'
    return `Усі умови виконані, ${when} — на сайті банера ще немає`
  }
  // A banner that has not passed the gate yet: the count is the server's own
  // (`bannerView` → gateSummary), so «5 з 8» here is the same number the strip
  // below prints — and it disappears the moment the banner is on the site.
  if (readiness && !readiness.ok && Number(readiness.required) > 0) {
    return `готовність ${Number(readiness.done) || 0} з ${Number(readiness.required)}`
  }
  return state.schedule
}

export default function BannerStateBar({
  banner = null,
  now = Date.now(),
  busyId = '',
  disabled = false,
  onMove,
  onHistory,
  onTick,
  ticking = false,
  clock = null,
}) {
  if (!banner || !banner.id) return null

  const state = bannerRowState(banner, now)
  const moves = bannerRowActions(banner, now)
  // A banner sitting in the archive has no campaign to move, so the one thing
  // the strip can offer is the way back — the same move the list's row carries,
  // never «Видалити» (removal is a decision for the list, where the row is).
  const restores = bannerRowSafeActions(banner).filter((meta) => meta.id === 'restore')
  const note = stateNote(banner, state)
  // «Позначити готовим» is a check, not a publication: when the strip also
  // offers the gold «Опублікувати», the quiet one is drawn first and explained
  // by its own tooltip, so the two are never mistaken for each other.
  const prepare = moves.find((meta) => meta.id === 'prepare') || null
  // What the clock will do next (or why it will do nothing) — null on a row the
  // server did not describe, and then the strip is exactly what it always was.
  const automation = bannerAutomationNote(banner, now)
  const lastTick = String(clock?.stored?.lastTickAt || clock?.lastRun?.ranAt || '').trim()

  return (
    <section
      aria-label={`Стан банера: ${bannerStatusLabel(state.status)}`}
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line-dark bg-graphite px-2.5 py-1.5"
    >
      <p className={`${EYEBROW} mr-0.5`}>Стан банера</p>
      <span
        title={state.hint}
        data-status={state.status}
        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10px] font-extrabold uppercase tracking-[0.1em] ${
          PILL[state.tone] || PILL.neutral
        }`}
      >
        <span aria-hidden="true" className="h-1 w-1 rounded-full bg-current" />
        {state.label}
      </span>

      {prepare ? (
        <button
          type="button"
          onClick={() => onMove?.(actionMeta('prepare'))}
          disabled={disabled || Boolean(busyId)}
          title={prepare.hint}
          className={BTN_GHOST}
        >
          {busyId === 'prepare' ? 'Перевіряємо…' : 'Позначити готовим'}
        </button>
      ) : null}

      {[...moves.filter((meta) => meta.id !== 'prepare'), ...restores].map((meta) => (
        <button
          key={meta.id}
          type="button"
          onClick={() => onMove?.(meta)}
          disabled={disabled || Boolean(busyId)}
          title={meta.hint}
          className={meta.className || BTN_GHOST}
        >
          {busyId === meta.id ? 'Хвилинку…' : meta.label}
        </button>
      ))}

      <button
        type="button"
        onClick={() => onHistory?.()}
        disabled={disabled || Boolean(busyId)}
        title="Усі зміни цього банера: створення, перевірка готовності, публікація, пауза, правки, кінець строку"
        className={BTN_GHOST}
      >
        Історія змін
      </button>

      <p className="ml-auto min-w-0 text-right text-[10.5px] leading-snug text-pewter">
        {note}
        {note !== state.schedule ? (
          <span className="block text-[10px] text-pewter/80">{state.schedule}</span>
        ) : null}
      </p>

      {/* ── Другий рядок: що зробить автоматика ────────────────────────────
          The clock starts and finishes campaigns with nobody logged in, so the
          one thing the owner cannot read anywhere else is «коли саме». The
          sentence is the server's (it knows the effective, paid-clamped window);
          only the countdown is computed here, from the ticking `now`, so it stays
          true while the card is open. */}
      {automation ? (
        <div className="flex w-full basis-full flex-wrap items-center gap-1.5 border-t border-line-dark/70 pt-1.5">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT[automation.tone] || DOT.neutral}`}
          />
          <span aria-hidden="true" className={`${EYEBROW} shrink-0`}>
            Автоматика
          </span>
          <p
            data-automation={automation.tone}
            title={automation.hint || ''}
            className={`min-w-0 flex-1 text-[10.5px] leading-snug ${
              automation.tone === 'danger'
                ? 'font-semibold text-danger/90'
                : automation.tone === 'warn'
                  ? 'font-semibold text-champagne'
                  : automation.tone === 'buy'
                    ? 'font-semibold text-white/90'
                    : 'text-pewter'
            }`}
          >
            {automation.text}
          </p>
          {automation.last ? (
            <span
              title="Останній перехід, який записала автоматика. Уся історія — у «Історія змін»."
              className="shrink-0 text-[10px] text-pewter/80"
            >
              {automation.last}
            </span>
          ) : null}
          {onTick ? (
            <button
              type="button"
              onClick={() => onTick()}
              disabled={disabled || ticking || Boolean(busyId)}
              title={
                lastTick
                  ? `Перевірити строки показу зараз — те саме, що сервер робить щохвилини. Остання автоматична перевірка: ${formatMoment(lastTick)}`
                  : 'Перевірити строки показу зараз — те саме, що сервер робить щохвилини, без входу в панель.'
              }
              className={`${BTN_GHOST} shrink-0`}
            >
              {ticking ? 'Перевіряємо…' : 'Перевірити строки зараз'}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
