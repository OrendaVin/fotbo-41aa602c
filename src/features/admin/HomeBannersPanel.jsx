import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createHomeBanner,
  fetchAdminHomeBanners,
  removeHomeBanner,
  updateHomeBanner,
} from '../../services/homepageApi.js'
import { AdminIcon, TONE_CLASSES, dateOnly } from './adminNav.js'
import { homeControlSummary } from './panels.js'
import { FieldInput } from './fields.jsx'
import HomeControlNav from './HomeControlNav.jsx'

// ── «Рекламні банери» ───────────────────────────────────────────────────────
// The paid bands of the front page: an image, a link, and the window of dates the
// advertiser paid for. Two places on the home page take them — under the banner
// and inside the page — plus the catalogue strip and the narrow rail in the page
// margins; all four are rows of db.json `adSlots` and are described on the
// «Рекламні місця» screen.
//
// THE CLOCK IS THE POINT. A banner is shown only when it is switched on AND
// today falls inside «з … по …». `adBannerStatus()` (src/lib/adBanners.js) makes
// that decision for the site, and this screen asks the same function — so the
// word «Показується» here can never contradict what a visitor sees, and a banner
// whose paid time is over leaves the page by itself instead of hanging there
// until somebody remembers it.
//
// WHAT THIS SCREEN REFUSES TO DO, ON PURPOSE: it never buys anything. A place is
// a slot and a banner is the picture in it; the money side (who paid, for how
// long) is the order that carries `orderId`, and the banner shows that number
// instead of inventing a price.

const inputClass =
  'w-full rounded-lg border border-line bg-bg px-2.5 py-1.5 text-xs font-medium text-text outline-none transition focus:border-primary/50 focus:ring-2 focus:ring-primary/15'

const STATUS_META = {
  active: { label: 'Показується', tone: 'done' },
  scheduled: { label: 'За розкладом', tone: 'new' },
  expired: { label: 'Строк минув', tone: 'muted' },
  disabled: { label: 'Вимкнений', tone: 'neutral' },
}

const IMAGE_FIELD = { name: 'bannerImage', type: 'image', accept: 'image/*' }
const ENABLED_FIELD = {
  name: 'bannerEnabled',
  type: 'boolean',
  onLabel: 'Увімкнений — показується у свої дати',
  offLabel: 'Вимкнений — не показується ніколи',
}

const emptyDraft = (slotKey = 'home_top') => ({
  id: '',
  slotKey,
  title: '',
  imageUrl: '',
  href: '',
  startsAt: '',
  endsAt: '',
  enabled: true,
  sortOrder: 0,
  orderId: '',
})

const dayOf = (value) => {
  const text = String(value || '')
  if (!text) return ''
  // A stored ISO moment becomes the calendar day the date input understands.
  return text.length > 10 ? text.slice(0, 10) : text
}

// `showHomeControl` — the strip of the four front-page screens. It belongs on
// «Рекламні банери» while that screen lives under home control; inside
// «Банерна реклама» (BannerAdsSectionPage.jsx) the tab rail above is the map, so
// the strip is switched off there and the screen keeps one heading, one job.
export default function HomeBannersPanel({ showHomeControl = true }) {
  const [banners, setBanners] = useState([])
  const [slots, setSlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [draft, setDraft] = useState(null)
  const [saving, setSaving] = useState(false)
  const [busy, setBusy] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const editorRef = useRef(null)

  const refresh = useCallback(async () => {
    const data = await fetchAdminHomeBanners()
    if (!data) {
      setError('Не вдалося прочитати рекламні банери. Оновіть сторінку.')
      setLoading(false)
      return
    }
    setBanners(Array.isArray(data.banners) ? data.banners : [])
    setSlots(Array.isArray(data.slots) ? data.slots : [])
    setLoading(false)
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const slotOf = useMemo(() => {
    const map = {}
    slots.forEach((slot) => {
      map[slot.key] = slot
    })
    return map
  }, [slots])

  const summary = useMemo(() => homeControlSummary({ banners }), [banners])

  const ordered = useMemo(() => {
    const slotOrder = (key) => Number(slotOf[key]?.sortOrder) || 999
    return [...banners].sort(
      (a, b) =>
        slotOrder(a.slotKey) - slotOrder(b.slotKey) ||
        (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0) ||
        String(a.id).localeCompare(String(b.id))
    )
  }, [banners, slotOf])

  const live = useMemo(() => banners.filter((banner) => banner.state === 'active'), [banners])

  const openEditor = (banner = null) => {
    setError('')
    setNotice('')
    setConfirmId('')
    setDraft(
      banner
        ? {
            ...emptyDraft(banner.slotKey || 'home_top'),
            ...banner,
            startsAt: dayOf(banner.startsAt),
            endsAt: dayOf(banner.endsAt),
          }
        : emptyDraft(slots.find((slot) => slot.key === 'home_top')?.key || slots[0]?.key || 'home_top')
    )
    // On a phone the form sits under the list: bring it into view instead of
    // leaving the owner to wonder whether the button did anything.
    window.setTimeout(() => {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 40)
  }

  const setField = (name, value) => {
    setNotice('')
    setDraft((prev) => (prev ? { ...prev, [name]: value } : prev))
  }

  const save = async () => {
    if (!draft) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        slotKey: draft.slotKey,
        title: draft.title,
        imageUrl: draft.imageUrl,
        href: draft.href,
        startsAt: dayOf(draft.startsAt),
        endsAt: dayOf(draft.endsAt),
        enabled: draft.enabled !== false,
        sortOrder: Number(draft.sortOrder) || 0,
      }
      if (draft.id) await updateHomeBanner(draft.id, payload)
      else await createHomeBanner(payload)
      await refresh()
      setDraft(null)
      setNotice(
        draft.id ? 'Банер збережено.' : 'Банер додано. Він показується у свої дати, якщо ввімкнений.'
      )
    } catch (err) {
      setError(String(err.message || err))
    }
    setSaving(false)
  }

  const toggleEnabled = async (banner) => {
    setBusy(banner.id)
    setError('')
    setNotice('')
    try {
      await updateHomeBanner(banner.id, { enabled: !banner.enabled })
      await refresh()
      setNotice(banner.enabled ? 'Банер вимкнено.' : 'Банер увімкнено.')
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy('')
  }

  const handleDelete = async (banner) => {
    if (confirmId !== banner.id) {
      setConfirmId(banner.id)
      setNotice('')
      return
    }
    setConfirmId('')
    setBusy(banner.id)
    setError('')
    try {
      await removeHomeBanner(banner.id)
      await refresh()
      setNotice('Банер видалено.')
    } catch (err) {
      setError(String(err.message || err))
    }
    setBusy('')
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-xs text-text-muted">
        Читаємо рекламні банери…
      </div>
    )
  }

  const slotLabel = (key) => slotOf[key]?.label || key || '— без місця —'
  const ratio = (key) => slotOf[key]?.ratio || '6/1'

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
                <AdminIcon name="card" className="h-4 w-4" />
              </span>
              {/* h2, not h1: this screen is one view inside «Банерна реклама»,
                  and the section's own head already carries the page's h1. */}
              <h2 className="font-serif text-lg font-bold text-text">Рекламні банери</h2>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-snug text-text-muted">
              Платні смуги на головній: картинка, посилання й строк показу. Банер зникає з сайту
              сам, щойно минає останній день строку — прибирати вручну не треба.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              Відкрити головну
            </Link>
            <button
              type="button"
              onClick={() => openEditor()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110"
            >
              + Додати банер
            </button>
          </div>
        </div>

        {showHomeControl ? <HomeControlNav /> : null}
      </header>

      {error ? (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold text-buy">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-line bg-surface px-3 py-2">
        <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES.done}`}>
          Показуються зараз: {summary.live}
        </span>
        {summary.scheduled ? (
          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES.new}`}>
            За розкладом: {summary.scheduled}
          </span>
        ) : null}
        {summary.expired ? (
          <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${TONE_CLASSES.muted}`}>
            Строк минув: {summary.expired}
          </span>
        ) : null}
        <span className="text-[11px] text-text-muted">
          {banners.length ? `Усього банерів: ${banners.length}` : 'Платних банерів ще немає'}
        </span>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,23rem)]">
        {/* ── The list ── */}
        <section className="space-y-2">
          {ordered.length ? (
            <ul className="space-y-2">
              {ordered.map((banner) => {
                const meta = STATUS_META[banner.state] || STATUS_META.disabled
                return (
                  <li
                    key={banner.id}
                    className={`rounded-xl border bg-surface ${
                      draft?.id === banner.id ? 'border-primary/50' : 'border-line'
                    }`}
                  >
                    <div className="flex items-start gap-2 p-2.5">
                      <div
                        className="grid h-14 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg"
                        style={{ backgroundColor: banner.avgColor || undefined }}
                      >
                        {banner.imageUrl ? (
                          <img
                            src={banner.imageUrl}
                            alt={banner.title || slotLabel(banner.slotKey)}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <AdminIcon name="banners" className="h-4 w-4 text-text-muted" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate text-xs font-bold text-text">
                            {banner.title || 'Без назви'}
                          </span>
                          <span
                            className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                              TONE_CLASSES[meta.tone]
                            }`}
                          >
                            {meta.label}
                          </span>
                          {banner.state === 'active' && banner.daysLeft ? (
                            <span className="text-[10px] text-text-muted">
                              ще {banner.daysLeft} дн.
                            </span>
                          ) : null}
                        </div>

                        <p className="mt-0.5 text-[11px] text-text-muted">
                          {slotLabel(banner.slotKey)} · {dateOnly(banner.startsAt)} — {dateOnly(banner.endsAt)}
                        </p>
                        {banner.href ? (
                          <p className="mt-0.5 truncate font-mono text-[10px] text-primary">{banner.href}</p>
                        ) : (
                          <p className="mt-0.5 text-[10px] text-text-muted">
                            Без посилання — банер не клікається
                          </p>
                        )}

                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditor(banner)}
                            className="rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            Редагувати
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleEnabled(banner)}
                            disabled={busy === banner.id}
                            className="rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                          >
                            {banner.enabled ? 'Вимкнути' : 'Увімкнути'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(banner)}
                            disabled={busy === banner.id}
                            className="rounded-lg border border-line px-2 py-1 text-[10px] font-semibold text-text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-50"
                          >
                            {confirmId === banner.id ? 'Точно видалити?' : 'Видалити'}
                          </button>
                          {banner.orderId ? (
                            <span className="text-[10px] text-text-muted">Замовлення {banner.orderId}</span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-line bg-surface p-4">
              <p className="text-xs font-semibold text-text">Рекламних банерів немає</p>
              <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
                Місця під банер на головній уже є — «під банером» і «всередині сторінки». Додайте
                перший банер, і смуга з’явиться на сайті у свої дати. Порожнє місце покупцю не
                показується: сторінка просто йде далі.
              </p>
              <button
                type="button"
                onClick={() => openEditor()}
                className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110"
              >
                + Додати банер
              </button>
            </div>
          )}

          {/* What the visitor actually sees, one strip per running banner. */}
          {live.length ? (
            <div className="rounded-xl border border-line bg-surface p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                Що зараз бачить покупець
              </p>
              <div className="mt-1.5 space-y-1.5">
                {live.map((banner) => (
                  <div key={`live-${banner.id}`} className="space-y-1">
                    <span className="text-[10px] font-semibold text-text-muted">
                      {slotLabel(banner.slotKey)}
                    </span>
                    <div
                      className="overflow-hidden rounded-lg border border-line bg-bg"
                      style={{ aspectRatio: ratio(banner.slotKey) }}
                    >
                      <img
                        src={banner.imageUrl}
                        alt={banner.title || 'Рекламний банер'}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        {/* ── The editor ── */}
        <section ref={editorRef} className="space-y-2">
          {draft ? (
            <div className="rounded-xl border border-primary/40 bg-surface p-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-text">
                  {draft.id ? 'Редагування банера' : 'Новий банер'}
                </h2>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="text-[11px] font-semibold text-text-muted transition-colors hover:text-primary"
                >
                  Закрити
                </button>
              </div>

              <div className="mt-2 space-y-2.5">
                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Рекламне місце
                  </span>
                  <select
                    className={inputClass}
                    value={draft.slotKey}
                    onChange={(event) => setField('slotKey', event.target.value)}
                  >
                    {(slots.length ? slots : [{ key: 'home_top', label: 'Головна — під банером' }]).map(
                      (slot) => (
                        <option key={slot.key} value={slot.key}>
                          {slot.label}
                          {slot.ratio ? ` · ${slot.ratio}` : ''}
                        </option>
                      )
                    )}
                  </select>
                  <span className="mt-0.5 block text-[10px] leading-snug text-text-muted">
                    {slotOf[draft.slotKey]?.description || 'Смуга на головній сторінці.'}
                  </span>
                </label>

                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Назва для панелі
                  </span>
                  <input
                    className={inputClass}
                    value={draft.title}
                    onChange={(event) => setField('title', event.target.value)}
                    placeholder="Наприклад, Тиждень знижок на електроніку"
                  />
                </label>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Зображення
                  </span>
                  <FieldInput
                    field={IMAGE_FIELD}
                    value={draft.imageUrl}
                    onChange={(value) => setField('imageUrl', value)}
                  />
                  <span className="mt-0.5 block text-[10px] leading-snug text-text-muted">
                    Горизонтальне фото під пропорцію місця (для головної — широке, приблизно 6:1).
                    Без зображення банер не зберігається: показувати було б нічого.
                  </span>
                </div>

                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Посилання
                  </span>
                  <input
                    className={inputClass}
                    value={draft.href}
                    onChange={(event) => setField('href', event.target.value)}
                    placeholder="/catalog?category=electronics або https://…"
                  />
                  <span className="mt-0.5 block text-[10px] text-text-muted">
                    Адреса на сайті або повне посилання. Порожньо — банер не клікається.
                  </span>
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                      Показувати з
                    </span>
                    <input
                      type="date"
                      className={inputClass}
                      value={dayOf(draft.startsAt)}
                      onChange={(event) => setField('startsAt', event.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                      Показувати по
                    </span>
                    <input
                      type="date"
                      className={inputClass}
                      value={dayOf(draft.endsAt)}
                      onChange={(event) => setField('endsAt', event.target.value)}
                    />
                  </label>
                </div>
                <span className="block text-[10px] leading-snug text-text-muted">
                  «По» включає останній день: банер зникне з сайту наступного ранку після цієї дати.
                  Порожні дати — показ без обмеження в часі, доки банер увімкнений.
                </span>

                <div>
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Показ
                  </span>
                  <FieldInput
                    field={ENABLED_FIELD}
                    value={draft.enabled}
                    onChange={(value) => setField('enabled', value)}
                  />
                </div>

                <label className="block">
                  <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Порядок у місці
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    className={inputClass}
                    value={draft.sortOrder ?? 0}
                    onChange={(event) => setField('sortOrder', Number(event.target.value) || 0)}
                  />
                  <span className="mt-0.5 block text-[10px] text-text-muted">
                    Місце показує один банер за раз — перший за порядком. Решта чекають своєї черги.
                  </span>
                </label>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
                <button
                  type="button"
                  onClick={save}
                  disabled={saving}
                  className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-50"
                >
                  {saving ? 'Зберігаємо…' : draft.id ? 'Зберегти банер' : 'Додати банер'}
                </button>
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="rounded-lg border border-line px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                >
                  Скасувати
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-line bg-surface p-3">
              <h2 className="text-xs font-bold text-text">Як це працює</h2>
              <ol className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-text-muted">
                <li>1. Виберіть місце: смуга під банером чи всередині сторінки.</li>
                <li>2. Завантажте широке зображення й додайте посилання.</li>
                <li>3. Поставте дати — банер показується рівно в цей строк.</li>
                <li>4. Увімкніть його. Вимкнений банер не показується навіть у свої дати.</li>
              </ol>
              <p className="mt-2 text-[11px] leading-relaxed text-text-muted">
                Смуга не з’являється на головній, якщо в ній немає чинного банера: порожнього місця
                покупець не бачить. Сама смуга вмикається й вимикається на екрані
                <Link to="/admin/home-blocks" className="mx-1 font-semibold text-primary hover:underline">
                  «Блоки головної»
                </Link>
                — там же й місця, до яких прив’язані банери.
              </p>
              <button
                type="button"
                onClick={() => openEditor()}
                className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:brightness-110"
              >
                + Додати банер
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
