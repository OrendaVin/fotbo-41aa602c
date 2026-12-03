// ── ONE PLACE, OPENED — the view sheet and the editor behind a row ─────────
//
// The table in «Місця розміщення» is a ledger: twelve rows, seven columns, and
// no room to explain anything. So both answers an owner needs about a single
// place open here, over the table, and close with one click:
//
//   SlotViewDialog    «Переглянути» — everything the place is: the page, the
//                     address shape, exactly where the strip sits, the room the
//                     layout reserved, which screens show it, its state, and the
//                     real addresses it covers right now;
//   SlotEditorDialog  «Редагувати» — the settings the owner really MAY change.
//
// WHAT IS EDITABLE, AND WHY ONLY THAT. The canonical registry
// (src/lib/adSlotRegistry.js) derives a place from the page that mounts it: the
// kind of page, the position and the pixels come from the layout, and a form
// that could move them would put a banner where no component draws one. So this
// dialog edits what is stored in db.json → `adSlots`:
//
//   name         what the advertiser reads in the offer;
//   description  where exactly the strip stands, in words;
//   sortOrder    the order of the list in the panel;
//   status       active or disabled — disabling never deletes the row, its
//                settings or the banners sold there, it only stops drawing it;
//   devices      Desktop / Mobile — which screens show the strip. The gutter
//                rail is desktop-only by the layout itself, so its mobile switch
//                is explained instead of being silently rewritable;
//   size         the seven numbers a banner is drawn from — the creative's own
//                width and height, the display cap of each screen (computer,
//                tablet, phone), an optional height ceiling and the fit rule.
//                One uploaded image is enough: the site scales it down with the
//                same arithmetic the preview shows (src/lib/bannerSize.js), so
//                what this dialog draws is what a visitor gets.
//
// THE SIZE FIELDS ARE SAFE TO EDIT, THE PAGE IS NOT. A place may be NARROWED —
// never widened past the column the page really reserves — because widening
// would lay the strip over the goods next to it. That ceiling is not a form
// validation the owner can talk their way around: the server checks the same
// numbers with the same function (server.js → prepareSlotSize).
//
// SAVING IS A PATCH OF THE PUBLIC COLLECTION the storefront reads, so a change
// is on the site the moment it is saved — no publish step, no second copy. A
// place that only exists as a built-in definition has no stored row yet: the
// dialog then writes one (`POST`) instead of telling the owner «not found».
//
// NOTHING ELSE IS TOUCHED. No banner, price, order, payment or promotion is read
// or changed here, and VIP/ТОП is a different system entirely.

import { useEffect, useId, useMemo, useState } from 'react'
import { create, patch } from '../../../services/api.js'
import { AD_SLOTS_COLLECTION } from '../../../data/adSlots.js'
import {
  desktopSizeLabel,
  deviceSupportLabel,
  mobileSizeHint,
  mobileSizeLabel,
  ratioLabel,
  slotPageTypeLabel,
  slotPositionHint,
  slotPositionLabel,
  slotStatusLabel,
  tabletSizeLabel,
} from '../../../lib/adSlotRegistry.js'
import { minHeightLabel } from '../../../lib/adSlotTable.js'
import {
  FIT_MODES,
  SIZE_LIMITS,
  fitModeHint,
  fitModeLabel,
  sizeLabel,
  validateSlotSize,
} from '../../../lib/bannerSize.js'
import { AdminIcon, ICONS } from '../adminNav.js'
import BannerFitPreview, { useSlotBanner } from './BannerFitPreview.jsx'

const FIELD =
  'w-full rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20'

const LABEL = 'mb-0.5 block text-[10px] font-bold uppercase tracking-[0.12em] text-pewter'

const CLOSE_ICON = ['M18 6 6 18', 'M6 6l12 12']
const PENCIL = ['M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4z', 'M13.5 6.5 17.5 10.5']
const CHECK = ['M20 6 9 17l-5-5']

/** A server refusal said in a sentence an owner can act on, not «PATCH … 409». */
export function friendlyError(error, fallback = 'Не вдалося зберегти місце. Спробуйте ще раз.') {
  const raw = String(error?.message || '')
  const detail = raw.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (detail) return detail[1]
  if (/\(401\)|Unauthorized/i.test(raw)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз, щоб зберегти місце.'
  }
  if (/Failed to fetch|NetworkError|Load failed/i.test(raw)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return fallback
}

/** Is this place kept by the page's own layout only, without a stored row yet? */
const isStored = (slot) => Boolean(slot?.stored)

/** The device switches of a place, as booleans the form can hold. */
function devicesOf(slot) {
  const list = Array.isArray(slot?.devices) ? slot.devices : null
  return {
    desktop: list ? list.includes('desktop') : slot?.deviceDesktop !== false,
    mobile: list ? list.includes('mobile') : slot?.deviceMobile !== false,
  }
}

// ── The sheet both dialogs stand in ────────────────────────────────────────

function Sheet({ open, onClose, eyebrow, title, subtitle, children, footer }) {
  const titleId = useId()

  // Escape closes — a place is a decision, not a page. While the sheet is open
  // the page behind it does not scroll, so a phone never loses its place.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-dark/75 backdrop-blur-sm sm:items-center sm:p-4">
      <button
        type="button"
        aria-label="Закрити"
        onClick={() => onClose?.()}
        className="absolute inset-0 cursor-default"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-line-dark bg-dark text-white shadow-lift shadow-dark/50 sm:rounded-2xl"
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/70 to-dark px-3.5 py-3 sm:px-4">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
              {eyebrow}
            </p>
            <h2 id={titleId} className="mt-0.5 font-serif text-base font-extrabold tracking-tight text-white sm:text-lg">
              {title}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-[11px] leading-snug text-pewter">{subtitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label="Закрити"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-line-dark text-pewter transition hover:border-gold/40 hover:text-gold"
          >
            <AdminIcon paths={CLOSE_ICON} className="h-3.5 w-3.5" />
          </button>
        </header>

        <div className="px-3.5 py-3 sm:px-4">{children}</div>

        {footer ? (
          <footer className="sticky bottom-0 flex flex-wrap items-center gap-1.5 border-t border-line-dark bg-graphite/80 px-3.5 py-2.5 backdrop-blur sm:px-4">
            {footer}
          </footer>
        ) : null}
      </div>
    </div>
  )
}

/** One fact: a small caps label, a value, and optionally the sentence behind it. */
function Fact({ label, value, hint, mono = false, tone = 'default' }) {
  const ink =
    tone === 'muted' ? 'text-pewter' : tone === 'gold' ? 'text-gold' : 'text-white'
  return (
    <div className="min-w-0">
      <p className={LABEL}>{label}</p>
      <p
        className={`text-[11.5px] font-semibold leading-snug ${ink} ${
          mono ? 'font-mono text-[11px] font-medium' : ''
        }`}
      >
        {value || '—'}
      </p>
      {hint ? <p className="mt-0.5 text-[10px] leading-snug text-pewter">{hint}</p> : null}
    </div>
  )
}

/** A framed group of facts, on the gold hairline the panel uses everywhere. */
function Group({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-line-dark bg-graphite/40 px-3 py-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <h3 className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-champagne">
          {title}
        </h3>
        {hint ? <p className="text-[10px] text-pewter">{hint}</p> : null}
      </div>
      <div className="mt-1.5 grid gap-2 sm:grid-cols-2">{children}</div>
    </section>
  )
}

// ── «Переглянути» ──────────────────────────────────────────────────────────

export function SlotViewDialog({ slot, open = true, onClose, onEdit }) {
  const routes = Array.isArray(slot?.pageRoutes) ? slot.pageRoutes : []
  const devices = devicesOf(slot)
  const openForSale = slot?.status === 'active'
  const banner = useSlotBanner(slot?.key)

  return (
    <Sheet
      open={open && Boolean(slot)}
      onClose={onClose}
      eyebrow="Рекламне місце"
      title={slot?.name || 'Рекламне місце'}
      subtitle={
        slot
          ? `${slot.pageLabel || slotPageTypeLabel(slot.pageType)} · ${slotPositionLabel(
              slot.position
            )}`
          : ''
      }
      footer={
        <>
          {onEdit ? (
            <button
              type="button"
              onClick={() => onEdit(slot)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-gold to-primary px-2.5 py-1.5 text-[11px] font-bold text-dark shadow-sm shadow-dark/40 transition hover:brightness-110 active:scale-[.98]"
            >
              <AdminIcon paths={PENCIL} className="h-3 w-3" />
              Редагувати
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-lg border border-line-dark px-2.5 py-1.5 text-[11px] font-bold text-pewter transition hover:border-gold/40 hover:text-champagne"
          >
            Закрити
          </button>
          <span className="ml-auto font-mono text-[10px] text-pewter">{slot?.key || ''}</span>
        </>
      }
    >
      {slot ? (
        <div className="space-y-2">
          {slot.orphan ? (
            <p className="rounded-lg border border-warn/30 bg-warn/10 px-2.5 py-2 text-[11px] leading-snug text-champagne">
              Сторінка, яка резервувала це місце, більше не існує. Місце лишається в панелі разом з
              історією банерів, але на сайті нічого не показує.
            </p>
          ) : null}

          <Group title="Де стоїть" hint={`порядок у списку — ${slot.sortOrder}`}>
            <Fact label="Сторінка сайту" value={slot.pageLabel || slotPageTypeLabel(slot.pageType)} />
            <Fact
              label="Тип сторінки"
              value={slotPageTypeLabel(slot.pageType)}
              hint={slot.pageCount ? `покриває ${slot.pageCount} адрес` : ''}
            />
            <Fact label="Адреса (шаблон)" value={slot.pageRoute} mono />
            <Fact
              label="Розташування"
              value={slotPositionLabel(slot.position)}
              hint={slotPositionHint(slot.position)}
            />
          </Group>

          <Group title="Розмір і пристрої" hint="ширину задаєте ви, колонку — верстка">
            <Fact
              label="Макет (одне фото)"
              value={sizeLabel({ width: slot.width, height: slot.height })}
              hint={`пропорція ${slot.proportion || ratioLabel(slot.ratio)}${
                slot.customSize ? ' · ваш розмір' : ' · з верстки місця'
              }`}
            />
            <Fact
              label="Розмір Desktop"
              value={desktopSizeLabel(slot)}
              hint={`${ratioLabel(slot.ratio)}${minHeightLabel(slot) ? ` · ${minHeightLabel(slot)}` : ''}`}
            />
            <Fact
              label="Розмір Tablet"
              value={tabletSizeLabel(slot)}
              hint={`ширина планшета ${slot.tabletMaxWidth || '—'} px`}
            />
            <Fact label="Розмір Mobile" value={mobileSizeLabel(slot)} hint={mobileSizeHint(slot)} />
            <Fact
              label="Правило показу"
              value={slot.fitModeLabel || fitModeLabel(slot.fitMode)}
              hint={fitModeHint(slot.fitMode)}
            />
            <Fact
              label="Пристрої"
              value={deviceSupportLabel(slot)}
              hint={
                devices.mobile
                  ? 'на телефоні та сама смуга на всю ширину'
                  : 'на телефонах це місце не показується'
              }
            />
            <Fact
              label="Стан"
              value={slotStatusLabel(slot.status)}
              tone={openForSale ? 'gold' : 'muted'}
              hint={
                openForSale
                  ? 'показує один банер, коли він опублікований'
                  : 'банер цього місця на сайті не показується'
              }
            />
          </Group>

          <BannerFitPreview
            size={slot.size}
            devices={devices}
            imageUrl={banner.imageUrl}
            imageTitle={banner.title}
            imageLive={banner.live}
            imageLoading={banner.loading}
          />

          {routes.length ? (
            <Group title="Адреси, які покриває" hint={slot.pageCount ? `усього ${slot.pageCount}` : ''}>
              <div className="sm:col-span-2">
                <ul className="flex flex-wrap gap-1">
                  {routes.map((route) => (
                    <li
                      key={route}
                      className="rounded border border-line-dark bg-dark px-1.5 py-[1px] font-mono text-[10px] text-champagne"
                    >
                      {route}
                    </li>
                  ))}
                  {slot.pageCount > routes.length ? (
                    <li className="px-1 py-[1px] text-[10px] text-pewter">
                      та ще {slot.pageCount - routes.length}
                    </li>
                  ) : null}
                </ul>
              </div>
            </Group>
          ) : null}

          <p className="flex items-start gap-2 px-0.5 text-[10.5px] leading-relaxed text-pewter">
            <AdminIcon paths={ICONS.eye} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
            <span>
              {isStored(slot)
                ? 'Це місце збережене у вашій базі: назву, опис, порядок, розмір, пристрої та перемикач можна змінити.'
                : 'Це місце існує тому, що його резервує сама сторінка. Змініть його налаштування — панель збереже їх окремо.'}
              {slot.updatedAt ? ` Оновлено: ${slot.updatedAt.slice(0, 10)}.` : ''}
            </span>
          </p>
        </div>
      ) : null}
    </Sheet>
  )
}

// ── «Редагувати» ───────────────────────────────────────────────────────────

/** One pixel field of a place's size: a label, a number, and its limits. */
function SizeField({ label, hint, value, onChange, min, max }) {
  return (
    <label className="min-w-0">
      <span className={LABEL}>{label}</span>
      <input
        type="number"
        inputMode="numeric"
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
        className={`${FIELD} tabular-nums`}
      />
      {hint ? <span className="mt-0.5 block text-[10px] leading-snug text-pewter">{hint}</span> : null}
    </label>
  )
}

export default function SlotEditorDialog({ slot, open = true, onClose, onSaved }) {
  const [draft, setDraft] = useState(() => makeDraft(slot))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // A different row means a different place: the form is refilled, never reused.
  useEffect(() => {
    setDraft(makeDraft(slot))
    setError('')
    setSaving(false)
  }, [slot])

  const set = (name, value) => setDraft((prev) => ({ ...prev, [name]: value }))

  // The gutter rail exists only from 1560px, so its mobile switch is a fact of
  // the layout, not a preference — it is shown, explained, and left alone.
  const mobileLocked = useMemo(() => slot?.position === 'sidebar', [slot?.position])

  // The ceiling of every width is the column the page really reserves. It is the
  // layout's, not the owner's: a strip may be narrowed, never widened.
  const sizeTemplate = useMemo(
    () => ({ maxWidth: slot?.containerWidth || slot?.maxWidth || 1240 }),
    [slot?.containerWidth, slot?.maxWidth]
  )

  // Validation and preview both read the SAME arithmetic the site draws with
  // (src/lib/bannerSize.js), so the number under a field and the strip on the
  // page can never tell two different stories.
  const sizeCheck = useMemo(() => validateSlotSize(draft, sizeTemplate), [draft, sizeTemplate])
  const previewSize = sizeCheck.value
  const sizeError = Object.values(sizeCheck.errors)[0] || ''
  const banner = useSlotBanner(slot?.key)

  const submit = async (event) => {
    event.preventDefault()
    const name = draft.name.trim()
    if (!name) {
      setError('Назва місця не може бути порожньою — її бачить рекламодавець.')
      return
    }
    const desktop = Boolean(draft.desktop)
    const mobile = mobileLocked ? false : Boolean(draft.mobile)
    if (!desktop && !mobile) {
      setError('Увімкніть хоча б один пристрій — інакше банер цього місця не покажеться ніде.')
      return
    }
    // A size that would cover the goods or vanish on a phone is stopped here,
    // in the owner's own words, before the server has to refuse it.
    if (!sizeCheck.ok) {
      setError(sizeError || 'Перевірте розмір банера.')
      return
    }

    setSaving(true)
    setError('')

    const changes = {
      name,
      // `label` is the mirror older screens read; both are written together so
      // the stored row can never say two different names.
      label: name,
      description: draft.description.trim(),
      sortOrder: Number(draft.sortOrder) || 0,
      status: draft.active ? 'active' : 'disabled',
      visible: Boolean(draft.active),
      deviceDesktop: desktop,
      deviceMobile: mobile,
      devices: [...(desktop ? ['desktop'] : []), ...(mobile ? ['mobile'] : [])],
      // The seven numbers of the size, already clamped to the place's column.
      // Nothing else in the row is touched by a size save.
      width: previewSize.width,
      height: previewSize.height,
      maxWidth: previewSize.maxWidth,
      tabletMaxWidth: previewSize.tabletMaxWidth,
      mobileMaxWidth: previewSize.mobileMaxWidth,
      maxHeight: previewSize.maxHeight,
      fitMode: previewSize.fitMode,
      ratio: previewSize.ratio,
    }

    try {
      try {
        await patch(AD_SLOTS_COLLECTION, slot.id, changes)
      } catch (failure) {
        // A place that exists only as a built-in definition has no stored row
        // yet: one is written instead of telling the owner it was «not found».
        if (!/\(404\)/.test(String(failure?.message || ''))) throw failure
        await create(AD_SLOTS_COLLECTION, { ...slot, ...changes })
      }
      onSaved?.(name)
    } catch (failure) {
      setError(friendlyError(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Sheet
      open={open && Boolean(slot)}
      onClose={onClose}
      eyebrow="Редагування місця"
      title={slot?.name || 'Рекламне місце'}
      subtitle={
        slot
          ? // The numbers are the DRAFT's, so the head moves with the fields: the
            // owner sees «1240 × 207» become «1000 × 300» while typing.
            `${slotPageTypeLabel(slot.pageType)} · ${slotPositionLabel(slot.position)} · ${sizeLabel(
              previewSize
            )}`
          : ''
      }
      footer={
        <>
          <button
            type="submit"
            form="slot-editor-form"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-b from-gold to-primary px-2.5 py-1.5 text-[11px] font-bold text-dark shadow-sm shadow-dark/40 transition hover:brightness-110 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <AdminIcon paths={CHECK} className="h-3 w-3" />
            {saving ? 'Зберігаємо…' : 'Зберегти'}
          </button>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="rounded-lg border border-line-dark px-2.5 py-1.5 text-[11px] font-bold text-pewter transition hover:border-gold/40 hover:text-champagne"
          >
            Скасувати
          </button>
          <span className="ml-auto font-mono text-[10px] text-pewter">{slot?.key || ''}</span>
        </>
      }
    >
      <form id="slot-editor-form" onSubmit={submit} className="space-y-2.5">
        <div className="grid gap-2.5 sm:grid-cols-2">
          <label className="min-w-0 sm:col-span-1">
            <span className={LABEL}>Назва місця</span>
            <input
              value={draft.name}
              onChange={(event) => set('name', event.target.value)}
              maxLength={120}
              autoFocus
              className={FIELD}
            />
          </label>

          <label className="min-w-0 sm:col-span-1">
            <span className={LABEL}>Порядок у списку</span>
            <input
              type="number"
              value={draft.sortOrder}
              onChange={(event) => set('sortOrder', event.target.value)}
              className={`${FIELD} tabular-nums`}
            />
          </label>

          <label className="min-w-0 sm:col-span-2">
            <span className={LABEL}>Розташування — де саме стоїть смуга</span>
            <textarea
              value={draft.description}
              onChange={(event) => set('description', event.target.value)}
              rows={2}
              maxLength={400}
              className={`${FIELD} resize-y leading-snug`}
            />
            <span className="mt-1 block text-[10px] leading-snug text-pewter">
              {slotPositionHint(slot?.position) || 'Опишіть місце словами рекламодавця.'}
            </span>
          </label>
        </div>

        {/* ── The size: one creative, every screen ──────────────────────── */}
        <fieldset className="rounded-xl border border-line-dark bg-graphite/40 px-3 py-2.5">
          <legend className={LABEL}>Розмір банера — один макет для всіх екранів</legend>

          <div className="grid grid-cols-2 gap-2">
            <SizeField
              label="Ширина макета, px"
              hint={`${SIZE_LIMITS.width.min}–${SIZE_LIMITS.width.max}`}
              value={draft.width}
              onChange={(value) => set('width', value)}
              min={SIZE_LIMITS.width.min}
              max={SIZE_LIMITS.width.max}
            />
            <SizeField
              label="Висота макета, px"
              hint={`${SIZE_LIMITS.height.min}–${SIZE_LIMITS.height.max}`}
              value={draft.height}
              onChange={(value) => set('height', value)}
              min={SIZE_LIMITS.height.min}
              max={SIZE_LIMITS.height.max}
            />
          </div>
          <p className="mt-1 text-[10px] leading-snug text-pewter">
            Пропорція{' '}
            <span className="font-semibold text-champagne">{previewSize.proportion}</span> — саме
            стільки ви просите в рекламодавця. Порожнє поле означає «як у верстці місця».
          </p>

          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <SizeField
              label="Ширина на комп’ютері"
              hint={`до ${previewSize.containerWidth} px`}
              value={draft.maxWidth}
              onChange={(value) => set('maxWidth', value)}
              min={SIZE_LIMITS.display.min}
              max={previewSize.containerWidth}
            />
            <SizeField
              label="На планшеті"
              hint={`до ${previewSize.maxWidth} px`}
              value={draft.tabletMaxWidth}
              onChange={(value) => set('tabletMaxWidth', value)}
              min={SIZE_LIMITS.display.min}
              max={previewSize.maxWidth}
            />
            <SizeField
              label="На телефоні"
              hint={`до ${previewSize.maxWidth} px`}
              value={draft.mobileMaxWidth}
              onChange={(value) => set('mobileMaxWidth', value)}
              min={SIZE_LIMITS.display.min}
              max={previewSize.maxWidth}
            />
          </div>

          <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)]">
            <SizeField
              label="Обмеження висоти, px"
              hint="0 — без обмеження"
              value={draft.maxHeight}
              onChange={(value) => set('maxHeight', value)}
              min={0}
              max={SIZE_LIMITS.maxHeight.max}
            />
            <div className="min-w-0">
              <span className={LABEL}>Правило показу</span>
              <div className="flex flex-wrap gap-1.5">
                {FIT_MODES.map((mode) => {
                  const on = draft.fitMode === mode.id
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => set('fitMode', mode.id)}
                      aria-pressed={on}
                      title={mode.hint}
                      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                        on
                          ? 'border-gold/60 bg-gold/15 text-gold'
                          : 'border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne'
                      }`}
                    >
                      {mode.label}
                    </button>
                  )
                })}
              </div>
              <span className="mt-1 block text-[10px] leading-snug text-pewter">
                {fitModeHint(draft.fitMode)}
              </span>
            </div>
          </div>

          {sizeError ? (
            <p
              role="alert"
              className="mt-2 rounded-lg border border-danger/40 bg-danger/15 px-2 py-1.5 text-[10.5px] font-semibold leading-snug text-white"
            >
              {sizeError}
            </p>
          ) : null}

          <BannerFitPreview
            className="mt-2"
            size={previewSize}
            devices={{
              desktop: Boolean(draft.desktop),
              mobile: mobileLocked ? false : Boolean(draft.mobile),
            }}
            imageUrl={banner.imageUrl}
            imageTitle={banner.title}
            imageLive={banner.live}
            imageLoading={banner.loading}
          />

          <p className="mt-1 text-[10px] leading-snug text-pewter">
            Ширину колонки задає верстка сторінки — {previewSize.containerWidth} px, тому ширше за
            неї місце не стане. Зміна діє на сайті одразу після збереження.
          </p>
        </fieldset>

        {/* ── The switch: on the site, or kept here with its history ─────── */}
        <fieldset className="rounded-xl border border-line-dark bg-graphite/40 px-3 py-2.5">
          <legend className={LABEL}>Стан місця</legend>
          <div className="flex flex-wrap gap-1.5">
            {[
              {
                id: 'active',
                label: 'Активне',
                hint: 'показує один банер, коли він опублікований',
              },
              {
                id: 'disabled',
                label: 'Вимкнене',
                hint: 'на сайті нічого не показує, історія лишається',
              },
            ].map((option) => {
              const active = draft.active === (option.id === 'active')
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => set('active', option.id === 'active')}
                  aria-pressed={active}
                  title={option.hint}
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                    active
                      ? 'border-gold/60 bg-gold/15 text-gold'
                      : 'border-line-dark bg-dark text-pewter hover:border-gold/40 hover:text-champagne'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
          <p className="mt-1 text-[10px] leading-snug text-pewter">
            Вимкнене місце не зникає з панелі: назва, опис, пристрої та історія банерів, проданих
            сюди, зберігаються.
          </p>
        </fieldset>

        {/* ── Which screens show the strip ──────────────────────────────── */}
        <fieldset className="rounded-xl border border-line-dark bg-graphite/40 px-3 py-2.5">
          <legend className={LABEL}>Пристрої</legend>
          <div className="space-y-1.5">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                checked={Boolean(draft.desktop)}
                onChange={(event) => set('desktop', event.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-gold"
              />
              <span className="min-w-0 text-[11px] leading-snug text-champagne">
                Desktop
                <span className="mt-0.5 block text-[10px] text-pewter">
                  комп’ютер і планшет — смуга в колонці сайту, {desktopSizeLabel(slot)}
                </span>
              </span>
            </label>

            <label className={`flex items-start gap-2 ${mobileLocked ? 'opacity-60' : ''}`}>
              <input
                type="checkbox"
                checked={mobileLocked ? false : Boolean(draft.mobile)}
                disabled={mobileLocked}
                onChange={(event) => set('mobile', event.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-gold disabled:cursor-not-allowed"
              />
              <span className="min-w-0 text-[11px] leading-snug text-champagne">
                Mobile
                <span className="mt-0.5 block text-[10px] text-pewter">
                  {mobileLocked
                    ? 'рейка в полі сторінки існує лише на широких екранах — на телефоні її немає'
                    : 'телефон — та сама смуга на всю ширину, без обрізання'}
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        <p className="flex items-start gap-2 rounded-lg border border-line-dark bg-dark px-2.5 py-2 text-[10.5px] leading-relaxed text-pewter">
          <AdminIcon paths={ICONS.eye} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
          <span>
            Сторінку, її адресу й точку на сторінці задає верстка — тут вони лише показані, інакше
            банер опинився б там, де його ніщо не малює. Розмір і пристрої — ваші: ними ви
            керуєте, а колонка сторінки лишається стелею.
          </span>
        </p>

        {error ? (
          <p
            role="alert"
            className="rounded-lg border border-danger/40 bg-danger/15 px-2.5 py-2 text-[11px] leading-snug text-white"
          >
            {error}
          </p>
        ) : null}
      </form>
    </Sheet>
  )
}

/** The form's starting state for a place — one place at a time, never shared. */
function makeDraft(slot) {
  const devices = devicesOf(slot)
  // Numbers are held as strings so a half-typed value («12») never collapses
  // into 0 under the cursor; `validateSlotSize` reads them as numbers.
  const num = (value) => (value === undefined || value === null ? '' : String(value))
  return {
    name: slot?.name || '',
    description: slot?.description || '',
    sortOrder: String(slot?.sortOrder ?? 0),
    active: slot?.status === 'active',
    desktop: devices.desktop,
    mobile: devices.mobile,
    // The seven numbers of the banner's size (src/lib/bannerSize.js).
    width: num(slot?.width),
    height: num(slot?.height),
    maxWidth: num(slot?.maxWidth),
    tabletMaxWidth: num(slot?.tabletMaxWidth),
    mobileMaxWidth: num(slot?.mobileMaxWidth),
    maxHeight: num(slot?.maxHeight ?? 0),
    fitMode: slot?.fitMode || FIT_MODES[0].id,
  }
}
