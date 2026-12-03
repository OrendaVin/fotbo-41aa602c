import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FieldInput } from './fields.jsx'
import { AdminIcon, ICONS } from './adminNav.js'
import { createHomeHero, listHomeHero, saveHomeHero } from '../../services/heroApi.js'
import { fetchAdminHomeConfig } from '../../services/homepageApi.js'
import { normalizeHero, pickHomeHero } from '../../lib/heroBanner.js'
import HERO_DEFAULTS, { HOME_HERO_ID } from '../home/heroDefaults.js'
import HeroPanel from '../home/HeroPanel.jsx'
import { LISTING_COMPOSER_PATH } from '../../lib/listingEntry.js'
import HomeControlNav from './HomeControlNav.jsx'
import { HOME_BLOCKS_PATH } from './adminNav.js'

// ── «Банер головної» ────────────────────────────────────────────────────────
// The first screen of the shop, edited in place: the eyebrow, the headline in
// its two lines, the subtitle and the two buttons. Nothing here is a
// screenshot of the banner — the preview on the right is the REAL <HeroPanel>
// the home page renders, fed with the draft, so what the owner sees is exactly
// what a visitor will see after «Зберегти».
//
// THE PHOTO FIELD IS GONE (with the column it filled). The right side of the
// banner is now an advertising place — «Розмістити рекламу» — see
// src/features/home/HeroAdCard.jsx. A photo already saved stays in db.json,
// untouched and unused: deleting the owner's file to tidy up a form is not this
// screen's business.
//
// One row of db.json `homeHero` is the whole screen (see src/lib/heroBanner.js).
// The address of this screen is /admin/home-hero — it is in the sidebar under
// «Каталог і контент» and is never linked from the public site.

// What the form owns. `placement` and `order` stay fixed: this row is the home
// banner itself, not a banner list.
const FIELDS = [
  {
    name: 'eyebrow',
    label: 'Надпис над заголовком',
    type: 'text',
    hint: 'Дрібний золотий рядок. Порожньо — рядка не буде.',
  },
  { name: 'title', label: 'Заголовок — перший рядок', type: 'text', required: true },
  {
    name: 'titleAccent',
    label: 'Заголовок — другий рядок (золотом)',
    type: 'text',
    hint: 'Друга половина заголовка. Порожньо — заголовок буде в один рядок.',
  },
  { name: 'subtitle', label: 'Пояснення під заголовком', type: 'textarea' },
  { name: 'primaryCtaLabel', label: 'Кнопка 1 — напис', type: 'text' },
  {
    name: 'primaryCtaHref',
    label: 'Кнопка 1 — куди веде',
    type: 'text',
    hint: 'Адреса на сайті, наприклад /catalog, або повне посилання https://…',
  },
  { name: 'secondaryCtaLabel', label: 'Кнопка 2 — напис', type: 'text' },
  {
    name: 'secondaryCtaHref',
    label: 'Кнопка 2 — куди веде',
    type: 'text',
    hint: `Порожньо або ${LISTING_COMPOSER_PATH} — форма подання оголошення (з урахуванням входу). Інша адреса буде відкрита як є.`,
  },
  // The «Фото банера» field is gone with the right column it filled: the first
  // screen's right side now sells advertising (see HeroAdCard.jsx). A photo
  // already uploaded stays in db.json untouched — it simply has no place on the
  // page any more, and a form field that changes nothing would be a lie.
  {
    name: 'active',
    label: 'Показувати банер на головній',
    type: 'boolean',
    onLabel: 'Показується',
    offLabel: 'Згорнуто в один рядок',
  },
]

const DRAFT_KEYS = FIELDS.map((field) => field.name)

const pick = (row) =>
  DRAFT_KEYS.reduce((draft, key) => {
    draft[key] = row[key]
    return draft
  }, {})

const labelClass = 'block text-xs font-semibold text-text'
const hintClass = 'mt-1 block text-[11px] leading-snug text-text-muted'

export default function HomeHeroPanel() {
  const [hero, setHero] = useState(() => normalizeHero(null, HERO_DEFAULTS))
  const [draft, setDraft] = useState(() => pick(normalizeHero(null, HERO_DEFAULTS)))
  const [recordId, setRecordId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [savedAt, setSavedAt] = useState('')
  // The banner is one row; whether it is DRAWN on the home page is the `hero`
  // block's own switch («Блоки головної»). A saved banner that never reaches the
  // site is the most confusing state this screen can be in, so it is checked
  // here and said out loud instead of being left for the owner to discover.
  const [heroBlockOn, setHeroBlockOn] = useState(true)

  useEffect(() => {
    let alive = true
    fetchAdminHomeConfig().then((config) => {
      if (!alive || !config) return
      const block = (config.blocks || []).find((row) => row.key === 'hero')
      if (block) setHeroBlockOn(block.visible !== false)
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    let alive = true
    listHomeHero().then((rows) => {
      if (!alive) return
      const current = pickHomeHero(rows, HERO_DEFAULTS)
      const stored = Array.isArray(rows)
        ? rows.find((row) => String(row.id) === String(current.id))
        : null
      setHero(current)
      setDraft(pick(current))
      // If the collection already holds the home-banner row, that is the one to
      // patch; a fresh database has none and the first save creates it.
      setRecordId(stored ? String(stored.id) : null)
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [])

  const set = (name, value) => {
    setDraft((prev) => ({ ...prev, [name]: value }))
    setSavedAt('')
  }

  // The draft with the defaults behind it — the same normalization the public
  // page runs, so the preview cannot promise something the site will not do.
  const previewHero = useMemo(
    () => normalizeHero({ ...draft, id: recordId || HOME_HERO_ID }, HERO_DEFAULTS),
    [draft, recordId]
  )

  const dirty = useMemo(
    () => DRAFT_KEYS.some((key) => String(draft[key] ?? '') !== String(pick(hero)[key] ?? '')),
    [draft, hero]
  )

  const handleSave = async () => {
    if (!String(draft.title || '').trim()) {
      setError('Заголовок не може бути порожнім.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const payload = { ...draft, placement: 'home-hero', order: 1 }
      if (recordId) {
        const updated = await saveHomeHero(recordId, payload)
        const next = normalizeHero({ ...payload, id: recordId, ...(updated || {}) }, HERO_DEFAULTS)
        setHero(next)
        setDraft(pick(next))
      } else {
        const created = await createHomeHero({ ...HERO_DEFAULTS, ...payload })
        const nextId = created && created.id != null ? String(created.id) : HOME_HERO_ID
        setRecordId(nextId)
        const next = normalizeHero({ ...payload, id: nextId }, HERO_DEFAULTS)
        setHero(next)
        setDraft(pick(next))
      }
      setSavedAt(new Date().toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' }))
    } catch (err) {
      setError(String(err.message || err))
    }
    setSaving(false)
  }

  const resetToDefaults = () => {
    const defaults = normalizeHero(null, HERO_DEFAULTS)
    setDraft(pick(defaults))
    setSavedAt('')
  }

  return (
    <div className="space-y-4">
      {/* ── Head: what this screen is, and the one action that matters ── */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <AdminIcon paths={ICONS.banners} className="h-4 w-4" />
            </span>
            <h1 className="font-serif text-lg font-bold text-text">Банер головної</h1>
          </div>
          <p className="mt-1 max-w-2xl text-xs leading-snug text-text-muted">
            Перший екран сайту: заголовок, пояснення, дві кнопки й рекламне місце. Зміни видно
            покупцям одразу після збереження.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            Відкрити головну
          </Link>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:brightness-110 disabled:opacity-60"
          >
            {saving ? 'Зберігаємо…' : 'Зберегти'}
          </button>
        </div>
      </header>

      <HomeControlNav />

      {!heroBlockOn ? (
        <p className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs font-semibold leading-snug text-text">
          Блок «Головний банер» вимкнено на головній, тому покупці цей банер не побачать.{' '}
          <Link to={HOME_BLOCKS_PATH} className="text-primary hover:underline">
            Увімкнути в «Блоки головної»
          </Link>
        </p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}

      {savedAt && !dirty ? (
        <p className="rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold text-buy">
          Збережено о {savedAt}. Банер на головній уже оновлено.
        </p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        {/* ── The form: compact, one field per row ── */}
        <section className="space-y-3 rounded-xl border border-line bg-surface p-3.5">
          {FIELDS.map((field) => (
            <div key={field.name}>
              <label htmlFor={field.name} className={labelClass}>
                {field.label}
                {field.required ? <span className="text-sold"> *</span> : null}
              </label>
              <div className="mt-1">
                <FieldInput
                  field={field}
                  value={draft[field.name]}
                  onChange={(value) => set(field.name, value)}
                />
              </div>
              {field.hint ? <span className={hintClass}>{field.hint}</span> : null}
            </div>
          ))}

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <button
              type="button"
              onClick={resetToDefaults}
              className="rounded-lg border border-line px-3 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
            >
              Повернути стандартний текст
            </button>
            <span className="text-[11px] text-text-muted">
              {dirty ? 'Є незбережені зміни' : 'Усе збережено'}
            </span>
          </div>
        </section>

        {/* ── The preview: the real banner, with the draft ── */}
        <section className="min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-text-muted">
              Як це виглядає на головній
            </h2>
            <span className="text-[11px] text-text-muted">
              {dirty ? 'чернетка — ще не збережено' : 'збережений варіант'}
            </span>
          </div>

          <div className="overflow-hidden rounded-xl border border-line">
            <HeroPanel hero={previewHero} total={0} sections={0} />
          </div>

          <p className="text-[11px] leading-snug text-text-muted">
            Це справжній банер сайту, а не малюнок. Праворуч від заголовка стоїть рекламне
            місце з кнопкою «Розмістити рекламу» — воно веде на сторінку замовлення реклами
            і не залежить від цих полів. На телефоні банер коротший, а рекламне місце стоїть
            під кнопками.
          </p>
        </section>
      </div>
    </div>
  )
}
