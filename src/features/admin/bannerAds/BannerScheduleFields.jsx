// ── КРОК 08 · СТРОК ПОКАЗУ — дві дати, стан і нотатка ──────────────────────
//
// The two moments are the whole life of a banner: the site shows it from the
// first and drops it by itself after the second. Nothing else on this screen has
// to be true for that to happen — no cron job, no «оновити сайт», no second
// switch: `src/lib/bannerSchedule.js` derives the state from these two dates
// every time anybody looks at the row, and the page asks the same function
// whether to draw the strip.
//
// SO THIS BAND IS THREE THINGS, IN THE ORDER THE OWNER NEEDS THEM
//
//   the dates    two moments, plus four one-click periods («7 днів» means seven
//                days FROM THE START DATE, not from this second — a period that
//                began last week is not seven days long);
//   the state    what the site will do with the banner once it is published,
//                in the panel's own six words. Derived, never typed: a status
//                field the owner could set by hand would be a fifth opinion
//                about a fact the clock already decides;
//   the note     the one free line the owner keeps for himself («рекламодавець
//                “БоксМаркет”, оплата за місяць») — it travels into the row, the
//                table and the history.
//
// WHY IT IS ITS OWN FILE. `scripts/banner-form-schedule-check.mjs` renders this
// band with real rows and reads the state, the sentences and the period straight
// off the markup; the panel is 800 lines and a block buried inside it is a block
// nobody has looked at twice.
//
// IT WRITES NOTHING. Every change goes up through `setField`, which is the
// panel's own draft state; the save — draft or publish — is the footer's job.

import { useId } from 'react'
import StatusChip from '../../../components/ui/StatusChip.jsx'
import {
  BANNER_STATUS,
  bannerStatus,
  bannerStatusHint,
  bannerStatusLabel,
  bannerStatusTone,
  bannerTimeLeft,
  formatMoment,
  parseMoment,
  toInputMoment,
} from '../../../lib/bannerSchedule.js'
import {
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
  TAB_OFF,
  TAB_ON,
  fieldClass,
} from './bannerAdsUi.js'
import { DATE_PRESETS, endAfterDays, draftLifecycle, presetOf, termDaysOfDraft } from './bannerFormDraft.js'

const text = (value) => String(value ?? '').trim()

/** «1 день · 3 дні · 7 днів» — the count in Ukrainian, for the chip and the line. */
export function daysLabel(count) {
  const value = Math.abs(Math.round(Number(count) || 0))
  const mod10 = value % 10
  const mod100 = value % 100
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'день'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'дні'
        : 'днів'
  return `${value} ${word}`
}

/** What the chip in the head says: the length of the period, or «без кінця». */
export function periodLabel(days) {
  const value = Math.round(Number(days) || 0)
  return value > 0 ? daysLabel(value) : 'без кінця'
}

/**
 * What the site will do with the banner these dates describe.
 *
 * The answer comes from `bannerStatus()` — the very function the storefront and
 * the list use — run on a row that is meant to be on the site. The owner's
 * current intent (a draft, a paused banner) is deliberately ignored here: the
 * question this line answers is «а що буде, коли я натисну “Опублікувати”?», and
 * mixing in the present state would make the answer about the wrong thing.
 *
 * `backwards` is a period that ends before it starts: the validator refuses it
 * with a sentence under the field, and this line says nothing rather than
 * inventing a state for dates that cannot exist.
 */
export function schedulePreview(draft = {}, now = Date.now()) {
  const startsAt = text(draft?.startsAt)
  const endsAt = text(draft?.endsAt)
  const start = parseMoment(startsAt)
  const end = parseMoment(endsAt, { end: true })
  const backwards = Number.isFinite(start) && Number.isFinite(end) && end <= start
  if (backwards) {
    return { backwards: true, status: '', label: '', tone: 'neutral', sentence: '', left: '' }
  }

  const status = bannerStatus({ status: 'published', startsAt, endsAt }, now)
  const left = status === BANNER_STATUS.ACTIVE || status === BANNER_STATUS.SCHEDULED
    ? bannerTimeLeft({ startsAt, endsAt }, now).label
    : ''

  const sentence =
    status === BANNER_STATUS.SCHEDULED
      ? `До ${formatMoment(startsAt)} на сайті його не видно: показ почнеться сам у цю хвилину.`
      : status === BANNER_STATUS.EXPIRED
        ? `Дата завершення вже позаду (${formatMoment(endsAt)}) — сайт банер не покаже. Поставте нову дату, щоб опублікувати.`
        : Number.isFinite(end)
          ? `Показ іде від першої хвилини публікації й закінчується сам ${formatMoment(endsAt)} — далі сайт його не покаже.`
          : 'Показ іде від першої хвилини публікації й триває, доки ви не знімете банер — дати завершення немає.'

  return {
    backwards: false,
    status,
    label: bannerStatusLabel(status),
    tone: bannerStatusTone(status),
    sentence,
    left,
  }
}

/**
 * The period and the state of the banner being written.
 *
 * The props are the panel's draft and its setter — nothing is stored here. The
 * state printed in the strip is derived from the dates (see `schedulePreview`),
 * and the state the banner is in RIGHT NOW (draft, paused, on the site) is
 * printed by `BannerStateBar` above, from the stored row.
 */
export default function BannerScheduleFields({
  draft = {},
  setField = () => {},
  errors = {},
  saving = false,
  now = Date.now(),
  banner = null,
}) {
  const startId = useId()
  const endId = useId()
  const noteId = useId()

  const start = parseMoment(draft?.startsAt)
  // The period starts at the start date when there is one: «7 днів» on a banner
  // that goes live next Monday must end the Monday after, not this Friday.
  const base = Number.isFinite(start) ? start : now
  const preview = schedulePreview(draft, now)
  const days = termDaysOfDraft(draft, now)
  const presetOn = presetOf(draft, base)
  // What the two dates will mean once saved — asked of the engine the scheduler
  // plans its transitions from, so «перерахується» is a fact and not a promise.
  const recalc = draftLifecycle(draft, { banner, now })
  // The window the site will really use — the typed dates tightened by the paid
  // one. Both ends are printed only when the money holds them back, so the band
  // never repeats the numbers the two fields above it already show.
  const paidEndLabel = Number.isFinite(recalc.effectiveEndMs) ? formatMoment(recalc.effectiveEndMs) : ''
  const paidStartLabel = Number.isFinite(recalc.effectiveStartMs) ? formatMoment(recalc.effectiveStartMs) : ''
  const showRecalc = recalc.datesChanged || recalc.clampedByPaid || recalc.clampedStartByPaid

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 08 · Строк показу</p>
          <h3 className={HEAD_TITLE}>Коли банер стоїть на сайті</h3>
          <p className={HEAD_HINT}>
            Дві дати — це весь строк, і за ним же рахується ціна. Сайт сам відкриває показ у хвилину
            початку й знімає банер, коли строк минає.
          </p>
        </div>
        <span className={CHIP_QUIET}>{periodLabel(days)}</span>
      </header>

      <div className={PANEL_BODY}>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor={startId} className={LABEL}>
              Початок показу
            </label>
            <div className="flex items-center gap-1">
              <input
                id={startId}
                type="datetime-local"
                value={draft?.startsAt || ''}
                onChange={(event) => setField('startsAt', event.target.value)}
                disabled={saving}
                className={`${fieldClass(Boolean(errors?.startsAt))} min-w-0 flex-1`}
              />
              <button
                type="button"
                onClick={() => setField('startsAt', toInputMoment(Date.now()))}
                disabled={saving}
                title="Поставити поточний момент"
                className={`${TAB_OFF} shrink-0 whitespace-nowrap`}
              >
                Зараз
              </button>
            </div>
            {errors?.startsAt ? (
              <p className={ERROR_TEXT}>{errors.startsAt}</p>
            ) : (
              <p className={HINT}>Порожньо — показ почнеться одразу після публікації.</p>
            )}
          </div>

          <div>
            <label htmlFor={endId} className={LABEL}>
              Завершення показу
            </label>
            <input
              id={endId}
              type="datetime-local"
              value={draft?.endsAt || ''}
              onChange={(event) => setField('endsAt', event.target.value)}
              disabled={saving}
              className={`${fieldClass(Boolean(errors?.endsAt))} min-w-0`}
            />
            {errors?.endsAt ? (
              <p className={ERROR_TEXT}>{errors.endsAt}</p>
            ) : (
              <p className={HINT}>Порожньо — банер стоїть, доки ви його не знімете.</p>
            )}
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1">
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter">
            Строк
          </span>
          {DATE_PRESETS.map((preset) => {
            const on = presetOn === preset.id
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setField('endsAt', preset.days ? endAfterDays(preset.days, base) : '')
                }
                disabled={saving}
                aria-pressed={on}
                title={
                  preset.days
                    ? `Поставити завершення через ${preset.days} днів від початку показу`
                    : 'Зняти дату завершення'
                }
                className={on ? TAB_ON : TAB_OFF}
              >
                {preset.label}
              </button>
            )
          })}
          <span className="ml-1 min-w-0 truncate text-[10px] text-pewter">
            {text(draft?.endsAt) ? `до ${formatMoment(draft.endsAt)}` : 'без дати завершення'}
          </span>
        </div>

        {/* ── Що зробить сайт із цим банером ───────────────────────────── */}
        {/* The answer is derived from the two dates by the same function the
            storefront asks, so this line cannot promise something the page will
            not do. A period that ends before it starts prints nothing here: the
            validator already says what is wrong, two centimetres above. */}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1.5">
          <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter">
            Після публікації
          </span>
          {preview.status ? (
            <>
              <StatusChip tone={preview.tone} size="xs">
                {preview.label}
              </StatusChip>
              <p
                className="min-w-0 flex-1 text-[10.5px] leading-snug text-pewter"
                title={bannerStatusHint(preview.status)}
                data-status={preview.status}
              >
                {preview.sentence}
              </p>
              {preview.left ? (
                <span className="shrink-0 text-[10px] font-bold tabular-nums text-champagne">
                  {preview.left}
                </span>
              ) : null}
            </>
          ) : (
            <p className="min-w-0 flex-1 text-[10.5px] leading-snug text-champagne">
              Дата завершення раніше за дату початку — виправте одну з них, і строк стане чинним.
            </p>
          )}
        </div>
        {errors?.termDays ? <p className={ERROR_TEXT}>{errors.termDays}</p> : null}

        {/* ── Перерахунок строку після збереження ─────────────────────────
            The server owns the moment a campaign starts and ends: it wakes up
            every minute, reads the stored dates and records the transition.
            Which means editing a date does not need a second switch — the next
            tick recalculates the two moments from the values below. What the
            owner must be told, though, is that this is exactly what will happen,
            and that a keyboard cannot extend a PAID period. Both sentences come
            from the derivation (bannerFormDraft → draftLifecycle), never from a
            guess typed here. */}
        {showRecalc ? (
          <div
            data-recalc={recalc.datesChanged ? 'dates' : recalc.clampedByPaid || recalc.clampedStartByPaid ? 'paid' : 'dates'}
            className="mt-2 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1.5"
          >
            <p className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter">
              Після збереження
            </p>
            {recalc.datesChanged ? (
              <p className="mt-0.5 text-[10.5px] leading-snug text-pewter">
                {`Дати змінено — сервер перерахує обидва моменти: показ почнеться ${
                  recalc.effectiveStart ? recalc.effectiveStartLabel : 'одразу після публікації'
                }, а завершиться ${recalc.effectiveEnd ? recalc.effectiveEndLabel : 'тоді, коли ви знімете банер'}.`}
              </p>
            ) : null}
            {recalc.clampedStartByPaid && paidStartLabel ? (
              <p className="mt-0.5 text-[10.5px] font-semibold leading-snug text-champagne">
                {`Оплачений строк починається пізніше: показ не почнеться раніше за ${paidStartLabel}. Зміна дат не подовжує оплату — новий період починається з нової оплати.`}
              </p>
            ) : null}
            {recalc.clampedByPaid && paidEndLabel ? (
              <p className="mt-0.5 text-[10.5px] font-semibold leading-snug text-champagne">
                {`Оплачений строк коротший за ці дати: показ зупиниться ${paidEndLabel}. Зміна дат не подовжує оплату — новий період починається з нової оплати.`}
              </p>
            ) : null}
            {recalc.next ? (
              <p className="mt-0.5 text-[10px] leading-snug text-pewter/80">
                {recalc.remaining ? `${recalc.next.label} · за ${recalc.remaining}` : recalc.next.label}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-2">
          <label htmlFor={noteId} className={LABEL}>
            Нотатка для себе
          </label>
          <textarea
            id={noteId}
            rows={2}
            value={draft?.note || ''}
            onChange={(event) => setField('note', event.target.value)}
            disabled={saving}
            placeholder="Наприклад: рекламодавець «БоксМаркет», оплата за місяць"
            className={FIELD}
          />
        </div>

        <p className={NOTE_TEXT}>
          Час береться з годинника вашого комп’ютера: сайт відкриває й закриває показ у ту саму
          хвилину, а «Строк» рахується від дати початку. Зміни в цьому блоці зберігаються кнопками
          внизу — «Зберегти чернетку» або «Опублікувати».
        </p>
      </div>
    </section>
  )
}
