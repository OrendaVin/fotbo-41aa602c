// ── THE SIZE IS INHERITED, NOT TYPED ───────────────────────────────────────
//
// The brief for this step is explicit: the owner picks a PLACE, and the place
// tells the form how big the banner is — the creative's own pixels, the display
// cap on the computer, the tablet and the phone, the height ceiling and the fit
// rule. Asking the owner to type those numbers again would be a second, worse
// copy of something the layout already decided, so this band only READS them out
// and then shows what they mean. There is no width input and no height input in
// the form, on purpose: the number lives on the place, in «Місця розміщення»,
// and the one link below goes there.
//
// THREE PARTS, ONE IDEA
//
//   the headline  «1200 × 600 px» — the whole size, with its width, its height
//                 and its proportion beside it, because those are the three
//                 things an advertiser asks for;
//   the ledger    the three screens, the height ceiling and the fit rule, every
//                 value a finished label from src/lib/bannerSize.js, so the panel
//                 cannot print a number the storefront disagrees with;
//   the honesty   a place whose own size was never set says so here, in words,
//                 and the save refuses to publish into it (bannerSchedule.js →
//                 validateBannerDraft) instead of drawing the creative at a
//                 width the page never reserved.
//
// THIS BAND ANSWERS «HOW BIG IS THIS PLACE?» — a fact of the place, known the
// moment the place is chosen, and needed BEFORE a file exists so the advertiser
// can make the right picture. The other half of the brief — «how will MY file
// look on each screen?» — cannot be answered before there is a file, so it lives
// in `BannerPreviewPanel` (step 05), directly under the upload field.
//
// THE NUMBERS COME THROUGH ONE ENGINE. `placeFit()` (src/lib/bannerFit.js) is
// the call the storefront mounts a strip with, so the three boxes this band
// prints are the three boxes a visitor is given — the size layer, the site and
// the preview are one arithmetic, not three that happen to agree today. The
// engine reads the numbers from whichever level of a record carries them (the
// registry spreads them, the form's options endpoint nests them under `size`),
// so a 600-px grid tile reads «600 × 150» here and not the layout's 1240 × 155.

import { Link } from 'react-router-dom'
import { DEVICE_KEYS, DEVICE_LABELS, sizeLabel } from '../../../lib/bannerSize.js'
// The one fit engine (part 7.3): the same three boxes, the same proportion and
// the same picture ceiling the storefront draws with. This band prints the
// place's numbers; it must print the ones the page will actually use.
import { placeFit } from '../../../lib/bannerFit.js'
import {
  CHIP_QUIET,
  EYEBROW,
  ERROR_TEXT,
  HEAD_HINT,
  HEAD_TITLE,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  WARN_TEXT,
} from './bannerAdsUi.js'
import { sizeGuardOf, sizeRowsOfSlot } from './bannerFormDraft.js'
import { bannerAdsPath } from '../bannerAdsNav.js'

/**
 * The three screens as one quiet line: «Комп’ютер 1240 × 207 · Планшет 768 × 128
 * · Телефон 360 × 60 px» — read from the shared engine, so the numbers printed
 * here are the numbers the page uses.
 */
function screensLine(slot) {
  const place = placeFit(slot)
  return DEVICE_KEYS.map((device) => {
    const box = place.boxes?.[device]
    return `${DEVICE_LABELS[device]} ${box ? sizeLabel(box) : '—'}`
  }).join(' · ')
}

/** One number of the headline: «1200 px» under «Ширина». */
function SizeCell({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-pewter">{label}</dt>
      <dd className="truncate text-[13px] font-extrabold tabular-nums text-white">{value}</dd>
    </div>
  )
}

/**
 * The size of the chosen place, read out — nothing is chosen or typed here.
 *
 * `error` / `warning` are the validator's own sentences about the size, so the
 * refusal appears under the numbers it is about rather than in a bag at the top.
 * The owner's own file has no part in this band: it is shown in step 05, once it
 * exists (see BannerPreviewPanel).
 */
export default function BannerDevicePreview({ slot = null, error = '', warning = '' }) {
  const guard = sizeGuardOf(slot)

  if (!slot || guard.state === 'none') {
    return (
      <section className={PANEL}>
        <header className={PANEL_HEAD}>
          <div className="min-w-0">
            <p className={EYEBROW}>Крок 03 · Розмір банера</p>
            <h3 className={HEAD_TITLE}>Розмір успадковується від місця</h3>
            <p className={HEAD_HINT}>
              Щойно ви оберете рекламне місце, тут з’являться його ширина й висота та три розміри
              екранів.
            </p>
          </div>
        </header>
        <div className={PANEL_BODY}>
          <p className={NOTE_TEXT}>{guard.message}</p>
          {error ? <p className={ERROR_TEXT}>{error}</p> : null}
        </div>
      </section>
    )
  }

  const size = guard.size
  const rows = sizeRowsOfSlot(slot).filter((row) => row.id !== 'creative')

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 03 · Розмір банера</p>
          <h3 className={HEAD_TITLE}>Розмір задає рекламне місце</h3>
          <p className={HEAD_HINT}>
            Один файл — і жодного обрізання: сайт зменшує його під екран, зберігаючи пропорцію.
          </p>
        </div>
        <p className="shrink-0 text-[10px] text-pewter">
          <span className={CHIP_QUIET}>{slot.name}</span>
        </p>
      </header>

      <div className={PANEL_BODY}>
        {/* ── The inherited size, as one headline ─────────────────────────── */}
        <div className="rounded-lg border border-gold/25 bg-gold/[0.07] px-2.5 py-1.5">
          <dl className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <div className="min-w-0">
              <dt className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-gold">
                Макет банера
              </dt>
              <dd className="text-[15px] font-extrabold leading-tight tabular-nums text-white">
                {sizeLabel(size)}
              </dd>
            </div>
            <SizeCell label="Ширина" value={`${guard.width} px`} />
            <SizeCell label="Висота" value={`${guard.height} px`} />
            <SizeCell label="Пропорція" value={size.proportion || '—'} />
          </dl>
          <p className="mt-0.5 text-[10px] leading-snug text-pewter">
            Розмір не вводиться в картці банера — змінити його можна лише в налаштуваннях місця.{' '}
            <Link
              to={bannerAdsPath('slots')}
              className="font-bold text-champagne underline decoration-gold/40 underline-offset-2 transition-colors hover:text-white"
            >
              Змінити розмір місця
            </Link>
          </p>
        </div>

        {/* ── The adaptation rules, one compact ledger ────────────────────── */}
        <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 sm:grid-cols-3">
          {rows.map((row) => (
            <div
              key={row.id}
              className="flex items-baseline justify-between gap-1 border-b border-line-dark/50 py-0.5"
            >
              <dt className="text-[9.5px] font-bold uppercase tracking-[0.1em] text-pewter">
                {row.label}
              </dt>
              <dd
                className="truncate text-[10.5px] font-semibold tabular-nums text-white"
                title={row.value}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <p className="mt-1 text-[10px] text-pewter">{screensLine(slot)}</p>

        {/* The place's own numbers are missing: a draft may be kept, a publish
            will be refused — and here is where the number lives. */}
        {guard.state === 'unset' ? <p className={WARN_TEXT}>{guard.message}</p> : null}
        {warning ? <p className={WARN_TEXT}>{warning}</p> : null}
        {error ? <p className={ERROR_TEXT}>{error}</p> : null}

        <p className="mt-1 text-[10px] leading-snug text-pewter">
          Ці три межі й цю пропорцію рахує той самий модуль, що малює смугу на сторінці сайту, і
          той самий, що показує перегляд у кроці 05 — розійтися вони не можуть.
        </p>

        <p className="mt-1 text-[10px] leading-snug text-pewter">
          Як ваш файл виглядатиме на кожному екрані — у кроці 05, одразу під завантаженим
          зображенням.
        </p>
      </div>
    </section>
  )
}
