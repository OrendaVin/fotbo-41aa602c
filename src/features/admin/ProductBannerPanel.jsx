import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, ICONS, money, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import ProductBannerPreview from './ProductBannerPreview.jsx'
import { ToggleSwitch } from './PromotionTariffRow.jsx'
import { adsPath } from './adsNav.js'
import {
  PRODUCT_BANNER_SIZES,
  PRODUCT_BANNER_STATUS_LABELS,
  formatKyivDateTime,
  productBannerDaysLeft,
  productBannerStatus,
  timeOf,
} from '../../lib/productBanner.js'
import { dayLabel } from '../../lib/promotionPricing.js'
import { getToken } from '../../services/api.js'
import {
  createProductBanner,
  deleteProductBanner,
  getAdminProductBanners,
  setProductBannerEnabled,
  updateProductBanner,
} from '../../services/productBannerApi.js'

// РЕКЛАМА › ТОВ-БАННЕР — the paid place on a listing page, as the owner's screen.
//
// ONE PLACE, TWO SHAPES, TWO PICTURES. The place sits on every listing page,
// right above «Інші оголошення продавця», and it is a 1200 × 200 strip on a
// computer and a 600 × 300 block on a phone — so the owner uploads one picture
// per shape. A phone picture is optional: without it the wide one is shown,
// cropped from the centre, and the panel says so instead of leaving a hole.
//
// WHAT THE OWNER DOES HERE:
//   • upload the wide picture and, if he wants, a separate one for phones;
//   • name the banner and give the address it leads to;
//   • set the term — the start and the end with a time, or a length the price
//     list already sells, which fills the end in for him;
//   • see BOTH shapes exactly as they will be printed, before publishing;
//   • switch the place off and on without losing the paid term;
//   • see the state of every banner — «показується», «заплановано»,
//     «вимкнено», «термін минув» — together with the days it has left.
//
// THE TERM IS THE CLOCK, NOT A FLAG. `productBannerStatus()` derives the state
// from `startsAt` / `endsAt`, so a banner whose term has run out leaves the site
// by itself and reappears here as «термін минув» — nobody has to remember to
// take it down. The switch is a second, unrelated clock: off means «not now»,
// and the paid days are still there when it is switched back on.
//
// THE PRICES ARE NOT TOUCHED. The lengths and their prices under the form are a
// READ of РЕКЛАМА › Ціни та тарифи: the screen shows what a term costs today and
// links to the price list, but never writes a price, an order or a receipt.

const CARD = 'rounded-2xl border border-line bg-surface'
const DAY = 24 * 60 * 60 * 1000
const INPUT =
  'w-full rounded-lg border border-text-muted/25 bg-bg px-3 py-2 text-sm text-text outline-none transition-colors focus:border-accent focus:bg-surface'

const COUNTERS = [
  { key: 'active', label: 'показується', tone: 'text-buy' },
  { key: 'scheduled', label: 'заплановано', tone: 'text-primary' },
  { key: 'disabled', label: 'вимкнено', tone: 'text-text-muted' },
  { key: 'expired', label: 'термін минув', tone: 'text-danger' },
]

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function Chip({ children, tone = 'neutral' }) {
  // The panel's one pill (src/components/ui/StatusChip.jsx). A banner's state
  // therefore wears the same chip as a payment request or a campaign — the old
  // hand-drawn copy of this pill was a pixel taller and carried its own four
  // colour ramps, which is exactly what made it look foreign on this screen.
  // `resolveTone` there still accepts the old names (muted / gold / green / red).
  return (
    <StatusChip tone={tone} size="xs">
      {children}
    </StatusChip>
  )
}

/** A sentence from a failed call — never a raw «PATCH … failed (400)». */
function friendlyError(err) {
  const message = String(err?.message || '')
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (match) return match[1]
  if (/\(401\)|Unauthorized/i.test(message)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз, щоб зберегти банер.'
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return 'Не вдалося зберегти банер. Спробуйте ще раз.'
}

// --- Time helpers ----------------------------------------------------------
// `datetime-local` speaks the browser's own clock in the shape
// «2026-12-01T15:30»; the store keeps an ISO moment. Both directions live here
// so a term typed in Kyiv survives a round trip unharmed.

function toLocalInput(value) {
  const time = timeOf(value)
  const date = new Date(Number.isFinite(time) ? time : Date.now())
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const localInputAfter = (days) => toLocalInput(Date.now() + Math.max(1, Number(days) || 1) * DAY)

/**
 * A `datetime-local` value → the exact moment, in the browser's own zone.
 * The panel types «01.12.2026, 15:30» and the store keeps an ISO instant, so a
 * term set in Kyiv means the same moment on a server that runs in UTC.
 */
function toIsoMoment(value) {
  const time = timeOf(value)
  return Number.isFinite(time) ? new Date(time).toISOString() : value
}

/** A stored row → the form the owner edits. */
function draftFromBanner(banner) {
  return {
    id: banner.id,
    name: banner.name,
    imageDesktopUrl: banner.imageDesktopUrl,
    imageMobileUrl: banner.imageMobileUrl,
    linkUrl: banner.linkUrl,
    startsAt: toLocalInput(banner.startsAt),
    endsAt: toLocalInput(banner.endsAt),
    tariffDays: Number(banner.tariffDays) || 0,
    enabled: banner.enabled !== false,
    hasOrder: Boolean(banner.orderId),
    pricePaid: Number(banner.pricePaid) || 0,
  }
}

/** A fresh banner: starts now, runs the shortest length the price list sells. */
function emptyDraft(terms) {
  const offered = terms.length ? terms : []
  const preferred = offered.find((term) => Number(term.days) === 7) || offered[0]
  const days = Number(preferred?.days) || 7
  return {
    id: '',
    name: '',
    imageDesktopUrl: '',
    imageMobileUrl: '',
    linkUrl: '',
    startsAt: toLocalInput(Date.now()),
    endsAt: localInputAfter(days),
    tariffDays: days,
    enabled: true,
    hasOrder: false,
    pricePaid: 0,
  }
}

/** What is still missing in the form — the server checks again, this is a hint. */
export function draftProblem(draft) {
  if (String(draft.name).trim().length < 2) return 'Вкажіть назву банера — щонайменше 2 символи.'
  if (!draft.imageDesktopUrl) return 'Завантажте зображення для комп’ютера — 1200 × 200 px.'
  if (!String(draft.linkUrl).trim()) return 'Вкажіть посилання, на яке веде банер.'
  const end = timeOf(draft.endsAt)
  if (!Number.isFinite(end)) return 'Вкажіть дату й час завершення показу.'
  const start = timeOf(draft.startsAt)
  if (Number.isFinite(start) && end <= start) return 'Завершення показу має бути пізніше за початок.'
  return ''
}

/** One picture of the place: upload, paste a link, look at it, remove it. */
function ImageUpload({ label, shape, hint, value, onChange }) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const size = PRODUCT_BANNER_SIZES[shape]

  const pick = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setUploading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('file', file)
      const response = await fetch('/api/upload', {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: form,
      })
      if (!response.ok) throw new Error(`upload ${response.status}`)
      const data = await response.json()
      if (!data?.url) throw new Error('no url')
      onChange(data.url)
    } catch (err) {
      const message = String(err?.message || err)
      setError(
        /401|Unauthorized/.test(message)
          ? 'Сесія панелі завершилася — увійдіть ще раз, щоб завантажити файл.'
          : 'Не вдалося завантажити файл. Спробуйте ще раз.',
      )
    }
    setUploading(false)
    event.target.value = ''
  }

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
          {label}
        </span>
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-text-muted">
          {size.width} × {size.height} px
        </span>
      </div>

      <div
        className="overflow-hidden rounded-lg border border-line bg-bg"
        style={{ aspectRatio: `${size.width} / ${size.height}` }}
      >
        {value ? (
          <img
            src={value}
            alt=""
            width={size.width}
            height={size.height}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center border border-dashed border-primary/30 bg-primary/[0.04] px-3 text-center text-[11px] font-semibold text-primary">
            Зображення не вибрано
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/5 px-2.5 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary/10 ${
            uploading ? 'cursor-wait opacity-60' : ''
          }`}
        >
          {uploading ? 'Завантаження…' : value ? 'Замінити' : 'Завантажити'}
          <input
            type="file"
            accept="image/*"
            onChange={pick}
            disabled={uploading}
            className="hidden"
          />
        </label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="text-xs font-semibold text-text-muted transition-colors hover:text-danger"
          >
            Прибрати
          </button>
        ) : null}
      </div>

      <input
        value={value || ''}
        onChange={(event) => onChange(event.target.value)}
        placeholder="або посилання https://…"
        className={`${INPUT} mt-2 text-xs`}
      />

      {error ? <p className="mt-1 text-[11px] font-semibold text-danger">{error}</p> : null}
      {hint ? <p className="mt-1 text-[10px] leading-snug text-text-muted">{hint}</p> : null}
    </div>
  )
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

export default function ProductBannerPanel({ initialStore = null, initialDraft = null }) {
  const [store, setStore] = useState(initialStore)
  const [loading, setLoading] = useState(!initialStore)
  const [loadError, setLoadError] = useState('')
  // `initialDraft` opens the screen straight in the editor — the render check
  // (scripts/product-banner-panel-check.mjs) uses it to look at the form; the
  // panel itself opens it with «Створити банер» or «Редагувати».
  const [draft, setDraft] = useState(() =>
    initialDraft ? { ...emptyDraft(initialStore?.terms || []), ...initialDraft } : null,
  )
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmId, setConfirmId] = useState('')

  const terms = useMemo(() => (Array.isArray(store?.terms) ? store.terms : []), [store])

  const load = useCallback(async () => {
    setLoadError('')
    try {
      setStore(await getAdminProductBanners())
    } catch (err) {
      setLoadError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const banners = store?.banners || []
  const counts = store?.counts || { active: 0, scheduled: 0, disabled: 0, expired: 0 }
  const liveId = store?.liveBannerId || null

  const startNew = () => {
    setDraft(emptyDraft(terms))
    setFormError('')
    setNotice('')
    setConfirmId('')
  }

  const startEdit = (banner) => {
    setDraft(draftFromBanner(banner))
    setFormError('')
    setNotice('')
    setConfirmId('')
  }

  const patchDraft = (changes) => setDraft((current) => ({ ...current, ...changes }))

  /** A length from the price list fills the end of the term in for the owner. */
  const applyTerm = (days) => {
    const whole = Math.max(0, Math.round(Number(days) || 0))
    if (!whole) {
      patchDraft({ tariffDays: 0 })
      return
    }
    patchDraft({ tariffDays: whole, endsAt: localInputAfter(whole) })
  }

  const save = async () => {
    if (!draft) return
    const problem = draftProblem(draft)
    if (problem) {
      setFormError(problem)
      return
    }

    setSaving(true)
    setFormError('')
    setNotice('')
    const payload = {
      name: String(draft.name).trim(),
      imageDesktopUrl: draft.imageDesktopUrl,
      imageMobileUrl: draft.imageMobileUrl,
      linkUrl: String(draft.linkUrl).trim(),
      startsAt: toIsoMoment(draft.startsAt),
      endsAt: toIsoMoment(draft.endsAt),
      tariffDays: Number(draft.tariffDays) || 0,
      pricePaid: Number(draft.pricePaid) || 0,
      enabled: Boolean(draft.enabled),
    }

    try {
      const next = draft.id
        ? await updateProductBanner(draft.id, payload)
        : await createProductBanner(payload)
      setStore(next)
      setNotice(draft.id ? 'Зміни збережено.' : 'Банер створено.')
      setDraft(null)
    } catch (err) {
      setFormError(friendlyError(err))
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (banner) => {
    setBusyId(banner.id)
    setNotice('')
    try {
      setStore(await setProductBannerEnabled(banner.id, !banner.enabled))
      setNotice(banner.enabled ? 'Показ вимкнено — строк банера збережено.' : 'Показ увімкнено.')
    } catch (err) {
      setNotice(friendlyError(err))
    } finally {
      setBusyId('')
    }
  }

  const remove = async (banner) => {
    setBusyId(banner.id)
    setNotice('')
    try {
      setStore(await deleteProductBanner(banner.id))
      setNotice('Банер видалено.')
      setConfirmId('')
      if (draft?.id === banner.id) setDraft(null)
    } catch (err) {
      setNotice(friendlyError(err))
    } finally {
      setBusyId('')
    }
  }

  const previewStatus = draft ? productBannerStatus(draft) : 'disabled'
  const previewDaysLeft = draft ? productBannerDaysLeft(draft) : 0

  return (
    <div className="space-y-4">
      {notice ? (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-buy/25 bg-buy/[0.07] px-3.5 py-2.5">
          <p className="text-xs font-semibold leading-snug text-buy">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="shrink-0 text-xs font-bold text-buy/70 transition-colors hover:text-buy"
            aria-label="Закрити повідомлення"
          >
            ✕
          </button>
        </div>
      ) : null}

      {loadError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5">
          <p className="text-xs font-semibold leading-snug text-danger">{loadError}</p>
          <button
            type="button"
            onClick={load}
            className="shrink-0 rounded-lg border border-danger/30 bg-surface px-2.5 py-1 text-xs font-bold text-danger transition-colors hover:bg-danger/15"
          >
            Спробувати ще раз
          </button>
        </div>
      ) : null}

      {/* ── The place itself: what it is, where it stands, how it is doing ── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold text-text">Місце на сторінці оголошення</h2>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted">
              Рекламна смуга на сторінці оголошення — перед блоком «Інші оголошення продавця».
              1200 × 200 px на комп’ютері, 600 × 300 px на телефоні. Коли активного банера немає,
              на сторінці не показується нічого.
            </p>
          </div>
          <button
            type="button"
            onClick={startNew}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/35 bg-gradient-to-r from-gold to-primary px-3 py-2 text-xs font-extrabold text-white shadow-sm shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:brightness-105"
          >
            <AdminIcon paths={ICONS.topBanner} className="h-3.5 w-3.5" />
            Створити банер
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-2.5 sm:px-5">
          {COUNTERS.map((counter) => (
            <span key={counter.key} className="inline-flex items-baseline gap-1.5">
              <span className={`text-sm font-extrabold tabular-nums ${counter.tone}`}>
                {counts[counter.key] || 0}
              </span>
              <span className="text-[11px] text-text-muted">{counter.label}</span>
            </span>
          ))}
          <span className="ml-auto text-[11px] text-text-muted">
            {liveId ? 'Зараз на сторінці оголошень діє один банер' : 'Зараз місце на сторінці порожнє'}
          </span>
        </div>
      </section>

      {/* ── The price list of the lengths — read-only, one click away ─────── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
            Строки й ціни
          </p>
          <Link
            to={adsPath('prices')}
            className="text-[11px] font-bold text-primary transition-colors hover:underline"
          >
            Змінити в «Ціни та тарифи» →
          </Link>
        </div>
        <div className="flex flex-wrap gap-1.5 px-4 pb-3 sm:px-5">
          {terms.length ? (
            terms.map((term) => (
              <span
                key={term.days}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-bg px-2 py-1 text-[11px] font-semibold text-text"
              >
                {dayLabel(term.days)}
                <span className="tabular-nums text-primary">{money(term.price)}</span>
              </span>
            ))
          ) : (
            <p className="text-[11px] leading-snug text-text-muted">
              У ціннику немає жодного відкритого строку для «тов-баннера» — відкрийте
              «Ціни та тарифи», щоб їх продавати.
            </p>
          )}
        </div>
      </section>

      {/* ── The editor, opened by «Створити» or by a row's «Редагувати» ───── */}
      {draft ? (
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">
                {draft.id ? 'Редагування банера' : 'Новий банер'}
              </h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Зображення для комп’ютера обов’язкове. Для телефона — окреме, за бажанням.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft(null)
                setFormError('')
              }}
              className="shrink-0 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-text-muted transition-colors hover:border-text/25 hover:text-text"
            >
              Закрити
            </button>
          </div>

          <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
            <div className="min-w-0 space-y-4">
              <div>
                <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                  Назва банера
                </label>
                <input
                  value={draft.name}
                  onChange={(event) => patchDraft({ name: event.target.value })}
                  placeholder="Наприклад: Знижка на палети до кінця тижня"
                  className={INPUT}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <ImageUpload
                  label="Комп’ютер"
                  shape="desktop"
                  hint="Обов’язкове. Широка смуга — видно на сторінці оголошення."
                  value={draft.imageDesktopUrl}
                  onChange={(url) => patchDraft({ imageDesktopUrl: url })}
                />
                <ImageUpload
                  label="Телефон"
                  shape="mobile"
                  hint="За бажанням. Без нього на телефоні показується широке зображення."
                  value={draft.imageMobileUrl}
                  onChange={(url) => patchDraft({ imageMobileUrl: url })}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                  Посилання переходу
                </label>
                <input
                  value={draft.linkUrl}
                  onChange={(event) => patchDraft({ linkUrl: event.target.value })}
                  placeholder="https://… або /catalog/electronics"
                  className={INPUT}
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                    Початок показу
                  </label>
                  <input
                    type="datetime-local"
                    value={draft.startsAt}
                    onChange={(event) => patchDraft({ startsAt: event.target.value })}
                    className={INPUT}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                    Завершення показу
                  </label>
                  <input
                    type="datetime-local"
                    value={draft.endsAt}
                    onChange={(event) => patchDraft({ endsAt: event.target.value })}
                    className={INPUT}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                  Строк за цінником
                </label>
                <select
                  value={String(draft.tariffDays || 0)}
                  onChange={(event) => applyTerm(event.target.value)}
                  className={INPUT}
                >
                  <option value="0">Свій строк (не з цінника)</option>
                  {terms.map((term) => (
                    <option key={term.days} value={String(term.days)}>
                      {dayLabel(term.days)} — {money(term.price)}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] leading-snug text-text-muted">
                  Вибір строку підставляє дату завершення. Ціни тут лише читаються —
                  змінюються вони в «Ціни та тарифи».
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-bg px-3 py-2.5">
                <ToggleSwitch
                  checked={draft.enabled}
                  onChange={(next) => patchDraft({ enabled: next })}
                  label="Показ банера"
                  onText="Показ увімкнено"
                  offText="Показ вимкнено"
                />
                <p className="min-w-0 flex-1 text-[11px] leading-snug text-text-muted">
                  Вимкнений банер не показується навіть у межах строку. Строк при цьому не
                  втрачається.
                </p>
              </div>

              {formError ? (
                <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold leading-snug text-danger">
                  {formError}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-gradient-to-r from-gold to-primary px-3.5 py-2 text-xs font-extrabold text-white shadow-sm shadow-primary/25 transition-transform hover:-translate-y-0.5 hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving ? 'Збереження…' : draft.id ? 'Зберегти зміни' : 'Створити банер'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null)
                    setFormError('')
                  }}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-xs font-bold text-text-muted transition-colors hover:border-text/25 hover:text-text"
                >
                  Скасувати
                </button>
              </div>
            </div>

            <div className="min-w-0">
              <ProductBannerPreview
                banner={draft}
                status={previewStatus}
                statusLabel={PRODUCT_BANNER_STATUS_LABELS[previewStatus]}
                daysLeft={previewDaysLeft}
                endsAtLabel={formatKyivDateTime(draft.endsAt)}
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* ── Every banner, with its state and the days it has left ─────────── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
          <h2 className="font-serif text-base font-bold text-text">
            Банери{' '}
            <span className="text-text-muted">
              · {banners.length} {plural(banners.length, 'запис', 'записи', 'записів')}
            </span>
          </h2>
          <p className="text-[11px] text-text-muted">
            {store?.now ? `Стан на ${formatKyivDateTime(store.now)}` : 'Стан оновлено'}
          </p>
        </div>

        {loading ? (
          <p className="px-4 py-6 text-sm text-text-muted sm:px-5">Завантаження…</p>
        ) : banners.length ? (
          <ul className="divide-y divide-line">
            {banners.map((banner) => {
              const status = productBannerStatus(banner)
              const daysLeft = productBannerDaysLeft(banner)
              const busy = busyId === banner.id

              return (
                <li key={banner.id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="w-36 shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
                      {banner.imageDesktopUrl ? (
                        <img
                          src={banner.imageDesktopUrl}
                          alt=""
                          width={PRODUCT_BANNER_SIZES.desktop.width}
                          height={PRODUCT_BANNER_SIZES.desktop.height}
                          loading="lazy"
                          className="aspect-[6/1] h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid aspect-[6/1] place-items-center text-[10px] font-semibold text-text-muted">
                          без фото
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-sm font-bold leading-tight text-text">
                          {banner.name || 'Без назви'}
                        </h3>
                        <Chip
                          tone={
                            status === 'active'
                              ? 'buy'
                              : status === 'expired'
                                ? 'danger'
                                : status === 'scheduled'
                                  ? 'gold'
                                  : 'neutral'
                          }
                        >
                          {PRODUCT_BANNER_STATUS_LABELS[status]}
                        </Chip>
                        {liveId === banner.id ? <Chip tone="gold">на сторінці</Chip> : null}
                      </div>

                      <p className="mt-1 text-[11px] leading-snug text-text-muted">
                        Строк: {formatKyivDateTime(banner.startsAt) || 'зараз'} —{' '}
                        {formatKyivDateTime(banner.endsAt) || '—'}
                        {status === 'active' && daysLeft > 0
                          ? ` · лишилось ${daysLeft} ${plural(daysLeft, 'день', 'дні', 'днів')}`
                          : ''}
                        {status === 'expired' ? ' · строк минув' : ''}
                      </p>

                      <p className="mt-0.5 break-all text-[11px] text-text-muted">
                        Посилання: {banner.linkUrl || '—'}
                      </p>

                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-text-muted">
                        <span>
                          {banner.imageMobileUrl
                            ? 'є окреме зображення для телефона'
                            : 'на телефоні — широке зображення'}
                        </span>
                        {banner.pricePaid > 0 ? (
                          <span className="font-semibold text-primary">
                            оплачено {money(banner.pricePaid)}
                          </span>
                        ) : null}
                        {banner.orderId ? <span>з замовлення №{banner.orderId}</span> : null}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <ToggleSwitch
                        checked={banner.enabled}
                        onChange={() => toggle(banner)}
                        label={banner.enabled ? 'Вимкнути показ' : 'Увімкнути показ'}
                        disabled={busy}
                        size="sm"
                      />
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(banner)}
                          className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          Редагувати
                        </button>
                        {banner.orderId ? (
                          <span className="rounded-lg border border-line bg-bg px-2 py-1 text-[10px] text-text-muted">
                            оплачений — лише вимкнути
                          </span>
                        ) : confirmId === banner.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => remove(banner)}
                              disabled={busy}
                              className="rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1 text-[11px] font-bold text-danger transition-colors hover:bg-danger/15 disabled:opacity-60"
                            >
                              {busy ? '…' : 'Видалити'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId('')}
                              className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text-muted transition-colors hover:text-text"
                            >
                              Ні
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmId(banner.id)}
                            className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-danger/30 hover:bg-danger/10 hover:text-danger"
                          >
                            Видалити
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="px-4 py-8 text-center sm:px-5">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
              <AdminIcon paths={ICONS.topBanner} className="h-5 w-5" />
            </span>
            <p className="mt-2.5 text-sm font-bold text-text">Банерів ще немає</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-text-muted">
              Поки жодного банера не створено, на сторінках оголошень рекламного блоку немає — і
              це правильно: порожньої рамки на сайті не буде.
            </p>
            <button
              type="button"
              onClick={startNew}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/5 px-3 py-1.5 text-xs font-extrabold text-primary transition-colors hover:bg-primary/10"
            >
              Створити перший банер
            </button>
          </div>
        )}
      </section>

      <p className="text-[11px] leading-relaxed text-text-muted">
        Строк банера рахується за годинником: коли він минає, банер зникає зі сторінок
        оголошень сам. Купівля банера покупцями з’явиться наступним кроком — тут його поки
        створює власник.
      </p>
    </div>
  )
}
