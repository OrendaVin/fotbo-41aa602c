// ── КРОК 06 · ЩО ЦЕЙ БАНЕР Є — назва, адреса і зведення вже обраного ───────
//
// Two of the things a banner owns are TYPED here: its internal name (what the
// table, the order and the history call it) and the address a visitor lands on
// after a click. Everything else the card needs was decided by earlier steps and
// is only READ BACK here — the page, the place, the size and the picture.
//
// WHY IT IS A SUMMARY AND NOT MORE FIELDS. Steps 01–05 already asked those four
// questions, each in the place where the answer could be checked: the page in a
// searchable list of the site's real addresses, the place in that page's own
// places, the size in the place's settings, the picture in an upload field that
// measures the file. Asking them a second time here would give the owner two
// places to change one fact — and the second one would be the wrong one.
//
// So the summary is deliberately NOT interactive: every row names a fact and
// where it came from. The one line above them says the same thing in words, so
// nobody hunts for an input that is not there.

import { useId } from 'react'
import { sizeLabel } from '../../../lib/bannerSize.js'
import {
  CHIP_QUIET,
  ERROR_TEXT,
  EYEBROW,
  HEAD_HINT,
  HEAD_TITLE,
  HINT,
  LABEL,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  fieldClass,
} from './bannerAdsUi.js'
import { fileNameOf } from './bannerFormDraft.js'

const text = (value) => String(value ?? '').trim()

/** One carried-over fact: a quiet label on the left, its value on the right. */
function CarriedRow({ label, value, title = '', muted = false }) {
  return (
    <div className="flex items-baseline justify-between gap-2 border-b border-line-dark/60 py-1 last:border-b-0">
      <dt className="shrink-0 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter">
        {label}
      </dt>
      <dd
        title={title || undefined}
        className={`min-w-0 truncate text-right text-[11px] font-semibold tabular-nums ${
          muted ? 'text-pewter' : 'text-white'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

/**
 * The banner's own identity, plus the four facts earlier steps already settled.
 *
 * `pageSummary` is the picker's own words («Каталог · Одяг · Кросівки»), `slot`
 * the chosen place with its position on the page, `sizeGuard` the place's size
 * (state `ok` means the size really belongs to the place), and the picture comes
 * from the draft — the file the owner is about to publish, not the one in the
 * database.
 */
export default function BannerInfoFields({
  draft = {},
  setField = () => {},
  errors = {},
  saving = false,
  pageSummary = null,
  slot = null,
  sizeGuard = null,
}) {
  const titleId = useId()
  const hrefId = useId()

  const image = text(draft?.imageFilename) || fileNameOf(draft?.imageUrl)
  const width = Math.round(Number(draft?.imageWidth) || 0)
  const height = Math.round(Number(draft?.imageHeight) || 0)
  const pixels = width > 0 && height > 0 ? `${width} × ${height} px` : ''

  const placeWidth = Math.round(Number(sizeGuard?.width) || 0)
  const placeHeight = Math.round(Number(sizeGuard?.height) || 0)
  const placeSize =
    placeWidth > 0 && placeHeight > 0 ? sizeLabel({ width: placeWidth, height: placeHeight }) : ''
  const placeWhere = text(slot?.positionLabel) || text(slot?.position)

  return (
    <section className={PANEL}>
      <header className={PANEL_HEAD}>
        <div className="min-w-0">
          <p className={EYEBROW}>Крок 06 · Основна інформація</p>
          <h3 className={HEAD_TITLE}>Назва й посилання банера</h3>
          <p className={HEAD_HINT}>
            Назва — для вас і для історії змін; посилання — куди перейде відвідувач. Сторінка, місце,
            розмір і файл уже обрані вище й лише зведені внизу.
          </p>
        </div>
        <span className={CHIP_QUIET}>Крок 06 з 08</span>
      </header>

      <div className={PANEL_BODY}>
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor={titleId} className={LABEL}>
              Назва банера
            </label>
            <input
              id={titleId}
              type="text"
              value={draft?.title || ''}
              onChange={(event) => setField('title', event.target.value)}
              disabled={saving}
              placeholder="Наприклад: Знижка 20% на бокси — листопад"
              className={fieldClass(Boolean(errors?.title))}
            />
            {errors?.title ? (
              <p className={ERROR_TEXT}>{errors.title}</p>
            ) : (
              <p className={HINT}>Бачить лише адміністратор — відвідувач цю назву не читає.</p>
            )}
          </div>

          <div>
            <label htmlFor={hrefId} className={LABEL}>
              Посилання банера
            </label>
            <input
              id={hrefId}
              type="text"
              inputMode="url"
              value={draft?.href || ''}
              onChange={(event) => setField('href', event.target.value)}
              disabled={saving}
              placeholder="https://shop.com.ua/boxes або /catalog?category=boxes"
              className={fieldClass(Boolean(errors?.href))}
            />
            {errors?.href ? (
              <p className={ERROR_TEXT}>{errors.href}</p>
            ) : (
              <p className={HINT}>Куди перейде відвідувач, натиснувши на банер.</p>
            )}
          </div>
        </div>

        <dl className="mt-2 rounded-lg border border-line-dark bg-graphite/40 px-2 py-1">
          <CarriedRow
            label="Сторінка"
            value={pageSummary?.label || 'не обрано'}
            muted={!pageSummary}
            title={pageSummary?.path || ''}
          />
          <CarriedRow
            label="Місце"
            value={slot ? [slot.name, placeWhere].filter(Boolean).join(' · ') : 'не обрано'}
            muted={!slot}
          />
          <CarriedRow
            label="Розмір"
            value={placeSize || '—'}
            muted={!placeSize}
            title={sizeGuard?.state === 'unset' ? sizeGuard?.message || '' : ''}
          />
          <CarriedRow
            label="Файл"
            value={image ? [image, pixels].filter(Boolean).join(' · ') : 'не завантажено'}
            muted={!image}
            title={image}
          />
        </dl>

        <p className={NOTE_TEXT}>
          Сторінку, місце, розмір і файл задають кроки 01–05 вище — тут вони тільки зведені в один
          рядок, щоб не вводити їх удруге.
        </p>
      </div>
    </section>
  )
}
