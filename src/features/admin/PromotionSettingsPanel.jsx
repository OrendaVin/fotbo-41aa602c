import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list, patch } from '../../services/api.js'
import { getPromotionSettings, savePromotionSettings } from '../../services/settingsApi.js'
import {
  durationLabel,
  normalizePromotionSettings,
  tierSettings,
  topupBonusFor,
} from '../../lib/promotions.js'
import { AdminIcon, chipTone, dateOnly, money, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'

// «Просування» — the owner's prices for the two paid tiers (VIP and ТОП), how
// long each one runs, and the bonus on a top-up.
//
// Everything on this screen is ONE row in db.json `promotionSettings`, read and
// written through /api/promotion-settings (public read, admin write). The home
// page, the seller's promotion dialog, the top-up form and the routes that
// charge for a tier all read the same row — so a price changed here is the
// price everywhere, immediately.
//
// The screen also lists the promotions that are running right now, so the owner
// can take one down early: cancelling a row clears the tier from the listing and
// the listing drops back to the ordinary grid.
//
// Nothing is saved until «Зберегти» is pressed, and the preview on the right
// always shows the DRAFT — what the site will look like after saving.

const TIER_META = {
  vip: {
    title: 'VIP-об’явлення',
    place: 'Перший ряд на головній сторінці',
    hint: 'Найпомітніше місце сайту: VIP-ряд стоїть над ТОП і над усіма іншими об’явленнями.',
    icon: ['M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z'],
    tile: 'bg-warn/15 text-warn',
    chip: 'border-warn/30 bg-warn/10 text-warn',
    ring: 'border-warn/40',
    keys: { enabled: 'vipEnabled', price: 'vipPrice', days: 'vipDurationDays' },
  },
  top: {
    title: 'ТОП-об’явлення',
    place: 'Другий ряд на головній сторінці',
    hint: 'Одразу під VIP — і першим у своєму розділі каталогу.',
    icon: ['M12 19V5', 'M5 12l7-7 7 7'],
    tile: 'bg-buy/10 text-buy',
    chip: 'border-buy/25 bg-buy/5 text-buy',
    ring: 'border-buy/40',
    keys: { enabled: 'topEnabled', price: 'topPrice', days: 'topDurationDays' },
  },
}

const TIER_ORDER = ['vip', 'top']

const inputClass =
  'mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

const labelClass = 'block text-xs font-semibold text-text'

/** The eight numbers this screen owns — what «Зберегти» compares. */
const pick = (row) => ({
  vipEnabled: row.vipEnabled !== false,
  vipPrice: Number(row.vipPrice) || 0,
  vipDurationDays: Number(row.vipDurationDays) || 0,
  topEnabled: row.topEnabled !== false,
  topPrice: Number(row.topPrice) || 0,
  topDurationDays: Number(row.topDurationDays) || 0,
  topupBonusEnabled: row.topupBonusEnabled !== false,
  topupBonusPercent: Number(row.topupBonusPercent) || 0,
})

function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50 ${
        checked ? 'border-buy/40 bg-buy' : 'border-line bg-text-muted/25'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

/** One tier: the switch, the price and the length of the run. */
function TierCard({ tierId, draft, onChange, disabled }) {
  const meta = TIER_META[tierId]
  const on = Boolean(draft[meta.keys.enabled])
  const price = Number(draft[meta.keys.price]) || 0
  const days = Number(draft[meta.keys.days]) || 0

  return (
    <section className={`rounded-2xl border bg-surface p-5 ${on ? meta.ring : 'border-line'}`}>
      <div className="flex items-start gap-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${on ? meta.tile : 'bg-text-muted/10 text-text-muted'}`}>
          <AdminIcon paths={meta.icon} className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">{meta.title}</h2>
              <p className="mt-0.5 text-xs font-semibold text-text-muted">{meta.place}</p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className={`text-xs font-semibold ${on ? 'text-buy' : 'text-text-muted'}`}>
                {on ? 'Продається' : 'Вимкнено'}
              </span>
              <Switch
                checked={on}
                disabled={disabled}
                label={meta.title}
                onChange={(next) => onChange(meta.keys.enabled, next)}
              />
            </div>
          </div>

          <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{meta.hint}</p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`${tierId}-price`} className={labelClass}>
                Ціна (грн)
              </label>
              <input
                id={`${tierId}-price`}
                type="number"
                min="0"
                step="1"
                value={draft[meta.keys.price]}
                onChange={(event) => onChange(meta.keys.price, event.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor={`${tierId}-days`} className={labelClass}>
                Термін дії (днів)
              </label>
              <input
                id={`${tierId}-days`}
                type="number"
                min="1"
                max="365"
                step="1"
                value={draft[meta.keys.days]}
                onChange={(event) => onChange(meta.keys.days, event.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          <p className="mt-2 rounded-lg bg-bg/70 px-3 py-2 text-[11px] leading-relaxed text-text-muted">
            Продавець заплатить <span className="font-bold text-text">{money(price)}</span> і об’явлення
            стоятиме в цьому ряді <span className="font-bold text-text">{durationLabel(days)}</span>.
            {on ? '' : ' Поки вимкнено, купити цей ряд неможливо.'}
          </p>
        </div>
      </div>
    </section>
  )
}

/** The buyer's side of the same settings: what a top-up of 100 ₴ turns into. */
function BonusCard({ draft, onChange, disabled }) {
  const on = Boolean(draft.topupBonusEnabled)
  const percent = Number(draft.topupBonusPercent) || 0
  const sample = 100
  const bonus = topupBonusFor(sample, draft)

  return (
    <section className={`rounded-2xl border bg-surface p-5 ${on ? 'border-primary/40' : 'border-line'}`}>
      <div className="flex items-start gap-4">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${on ? 'bg-primary/10 text-primary' : 'bg-text-muted/10 text-text-muted'}`}>
          <AdminIcon paths={['M12 3v18', 'M17 8H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6']} className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">Бонус за поповнення балансу</h2>
              <p className="mt-0.5 text-xs font-semibold text-text-muted">Акція для покупців</p>
            </div>
            <div className="flex items-center gap-2.5">
              <span className={`text-xs font-semibold ${on ? 'text-buy' : 'text-text-muted'}`}>
                {on ? `+${percent} %` : 'Вимкнено'}
              </span>
              <Switch
                checked={on}
                disabled={disabled}
                label="Бонус за поповнення"
                onChange={(next) => onChange('topupBonusEnabled', next)}
              />
            </div>
          </div>

          <p className="mt-1.5 text-sm leading-relaxed text-text-muted">
            Баланс потрібен лише для реклами об’явлень. Бонус діє тільки на поповнення — на покупки
            товарів він не поширюється. Увімкнений бонус покупець бачить у кабінеті та у формі поповнення.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="bonus-percent" className={labelClass}>
                Відсоток до поповнення
              </label>
              <input
                id="bonus-percent"
                type="number"
                min="0"
                max="100"
                step="1"
                value={draft.topupBonusPercent}
                onChange={(event) => onChange('topupBonusPercent', event.target.value)}
                className={inputClass}
              />
            </div>
            <div className="flex items-end">
              <p className="w-full rounded-lg border border-buy/25 bg-buy/5 px-3 py-2.5 text-xs leading-relaxed text-text">
                Поповнення {money(sample)} → на баланс{' '}
                <span className="font-bold text-buy">{money(sample + bonus)}</span>
                {bonus > 0 ? ` (бонус ${money(bonus)})` : ''}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The seller's dialog, drawn from the draft — so the owner sees the price
 *  before saving it. */
function SellerPreview({ draft }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
        Як це бачить продавець
      </p>
      <div className="mt-3 space-y-2">
        {TIER_ORDER.map((tierId) => {
          const meta = TIER_META[tierId]
          const tier = tierSettings(draft, tierId)
          const on = tier?.enabled
          return (
            <div
              key={tierId}
              className={`rounded-xl border p-3 ${on ? meta.chip : 'border-line bg-bg/60'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold">{meta.title}</span>
                <span className="text-sm font-extrabold">{on ? tier.priceLabel : '—'}</span>
              </div>
              <p className="mt-0.5 text-[11px] font-semibold opacity-80">
                {on ? `${tier.durationLabel} · ${meta.place.toLowerCase()}` : 'Вимкнено — купити неможливо'}
              </p>
            </div>
          )
        })}
      </div>

      <div className="mt-3 rounded-xl border border-line bg-bg/60 p-3">
        <p className="text-xs font-bold text-text">Публікація</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
          Кожне об’явлення публікується в звичайному режимі. VIP і ТОП — платне підняття, яке продавець
          купує вже після публікації, зі свого балансу або карткою.
        </p>
      </div>

      <div className="mt-3 rounded-xl border border-line bg-bg/60 p-3">
        <p className="text-xs font-bold text-text">Головна сторінка</p>
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-warn" />
            <span className="text-[11px] font-semibold text-text">Перший ряд — VIP</span>
            <span className="ml-auto text-[11px] text-text-muted">
              {draft.vipEnabled !== false ? 'показується' : 'порожній'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-buy" />
            <span className="text-[11px] font-semibold text-text">Другий ряд — ТОП</span>
            <span className="ml-auto text-[11px] text-text-muted">
              {draft.topEnabled !== false ? 'показується' : 'порожній'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-text-muted/40" />
            <span className="text-[11px] font-semibold text-text">Нижче — усі інші</span>
            <span className="ml-auto text-[11px] text-text-muted">завжди</span>
          </div>
        </div>
      </div>
    </div>
  )
}

/** A stored promotion row, in the shape this screen reads. Older rows carry a
 *  `plan`/`placement` pair instead of a tier, so both are understood. */
function readPromotion(row) {
  const raw = String(row.tier || row.placement || '').toLowerCase()
  const tier = raw === 'vip' ? 'vip' : 'top'
  const endAt = row.endAt || row.expiresAt || ''
  const until = new Date(endAt).getTime()
  const cancelled = String(row.status || '') === 'cancelled'
  const status = cancelled ? 'cancelled' : Number.isFinite(until) && until > Date.now() ? 'active' : 'expired'
  return {
    id: row.id,
    listingId: row.listingId || row.productId || '',
    collection: row.collection || '',
    name: row.listingName || row.title || 'Об’явлення',
    tier,
    price: Number(row.price) || 0,
    endAt,
    createdAt: row.createdAt || '',
    status,
  }
}

const STATUS_LABEL = {
  active: { label: 'Активне', tone: 'done' },
  expired: { label: 'Завершилось', tone: 'muted' },
  cancelled: { label: 'Скасоване', tone: 'danger' },
}

export default function PromotionSettingsPanel() {
  const [saved, setSaved] = useState(() => normalizePromotionSettings({}))
  const [draft, setDraft] = useState(() => normalizePromotionSettings({}))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const [promotions, setPromotions] = useState([])
  const [promotionsLoading, setPromotionsLoading] = useState(true)
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let alive = true
    getPromotionSettings()
      .then((next) => {
        if (!alive) return
        setSaved(next)
        setDraft(next)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [])

  const loadPromotions = useCallback(() => {
    setPromotionsLoading(true)
    list('promotions')
      .then((rows) => setPromotions(Array.isArray(rows) ? rows : []))
      // A failure here must never hide the settings above — the prices are the
      // reason the owner opened this screen.
      .catch(() => setPromotions([]))
      .finally(() => setPromotionsLoading(false))
  }, [])

  useEffect(loadPromotions, [loadPromotions])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  const rows = useMemo(
    () =>
      promotions
        .map(readPromotion)
        .sort((a, b) => {
          const rank = { active: 0, expired: 1, cancelled: 2 }
          if (rank[a.status] !== rank[b.status]) return rank[a.status] - rank[b.status]
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
        }),
    [promotions]
  )

  const activeRows = rows.filter((row) => row.status === 'active')
  const vipActive = activeRows.filter((row) => row.tier === 'vip').length
  const topActive = activeRows.filter((row) => row.tier === 'top').length
  const earned = rows
    .filter((row) => row.status !== 'cancelled')
    .reduce((sum, row) => sum + row.price, 0)

  const dirty = useMemo(() => JSON.stringify(pick(draft)) !== JSON.stringify(pick(saved)), [draft, saved])

  const set = (key, value) => setDraft((prev) => ({ ...prev, [key]: value }))

  const summary = useMemo(() => {
    const off = TIER_ORDER.filter((tierId) => draft[TIER_META[tierId].keys.enabled] === false)
    if (!off.length) return { label: 'VIP і ТОП продаються', tone: 'done' }
    if (off.length === TIER_ORDER.length) return { label: 'Рекламу вимкнено', tone: 'danger' }
    return { label: `${TIER_META[off[0]].title} вимкнено`, tone: 'new' }
  }, [draft])

  async function handleSave() {
    setError('')
    const next = pick(draft)

    if (next.vipPrice < 0 || next.topPrice < 0) {
      setError('Ціна не може бути від’ємною.')
      return
    }
    if (next.vipDurationDays < 1 || next.topDurationDays < 1) {
      setError('Термін дії — від 1 дня.')
      return
    }
    if (next.topupBonusPercent < 0 || next.topupBonusPercent > 100) {
      setError('Бонус за поповнення — відсоток від 0 до 100.')
      return
    }
    if (next.topupBonusEnabled && next.topupBonusPercent <= 0) {
      setError('Увімкнений бонус не може бути 0 % — вкажіть відсоток або вимкніть акцію.')
      return
    }

    setSaving(true)
    try {
      const stored = await savePromotionSettings(next)
      setSaved(stored)
      setDraft(stored)
      setNotice('Збережено. Нові ціни, терміни та бонус уже діють на сайті.')
    } catch (err) {
      setError(String(err?.message || err))
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    setDraft(saved)
    setError('')
  }

  /** Take a running promotion down: the row is cancelled and the tier is
   *  cleared from the listing, so it drops back into the ordinary grid. */
  async function revoke(row) {
    setBusyId(row.id)
    setError('')
    try {
      await patch('promotions', row.id, {
        status: 'cancelled',
        cancelledAt: new Date().toISOString(),
        cancelledBy: 'admin',
      })
      if (row.collection && row.listingId) {
        await patch(row.collection, row.listingId, {
          promotedUntil: '',
          promotionPlan: '',
          promotionPlacement: '',
          promotionTier: 'none',
          promotionExpiresAt: '',
        })
      }
      setNotice(`Рекламу «${row.name}» знято — об’явлення повернулось у звичайний список.`)
      loadPromotions()
    } catch (err) {
      setError(String(err?.message || err))
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <nav aria-label="Навігація" className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
        <Link to="/admin" className="transition-colors hover:text-primary">
          Панель
        </Link>
        <span className="text-text-muted/40">/</span>
        <span>Реклама</span>
        <span className="text-text-muted/40">/</span>
        <span className="font-semibold text-text">Реклама</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Реклама
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Ціни й терміни двох платних рядів на головній сторінці та бонус за поповнення балансу. Зміни
            діють одразу після збереження — і для продавця, і для покупця.
          </p>
        </div>
        <StatusChip tone={chipTone(summary.tone)} plain dot>
          {summary.label}
        </StatusChip>
      </div>

      {notice && (
        <div role="status" className="rounded-xl border border-buy/30 bg-buy/10 px-4 py-3 text-sm font-medium text-buy">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="space-y-4">
          {loading ? (
            <>
              <div className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
              <div className="h-44 animate-pulse rounded-2xl border border-line bg-surface" />
              <div className="h-40 animate-pulse rounded-2xl border border-line bg-surface" />
            </>
          ) : (
            <>
              {TIER_ORDER.map((tierId) => (
                <TierCard
                  key={tierId}
                  tierId={tierId}
                  draft={draft}
                  onChange={set}
                  disabled={saving}
                />
              ))}
              <BonusCard draft={draft} onChange={set} disabled={saving} />
            </>
          )}

          {/* Save bar — the only way anything changes */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || loading || !dirty}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/20 transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? 'Зберігаємо…' : 'Зберегти'}
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={saving || !dirty}
              className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
            >
              Скасувати зміни
            </button>
            <p className="ml-auto text-xs text-text-muted">
              {dirty ? 'Є незбережені зміни' : 'Збережено — сайт працює за цими налаштуваннями'}
            </p>
          </div>
        </div>

        <div className="space-y-3 lg:sticky lg:top-4">
          <SellerPreview draft={draft} />
          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-serif text-base font-bold text-text">Що варто знати</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-text-muted">
              <li>• Об’явлення завжди публікується в звичайному режимі — VIP і ТОП це платне підняття.</li>
              <li>• Вимкнений ряд не можна купити, але вже оплачена реклама діє до кінця терміну.</li>
              <li>• Оплата йде з балансу продавця, а якщо його не вистачає — карткою.</li>
              <li>• Бонус за поповнення стосується лише балансу, не покупок товарів.</li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link
                to="/admin/payments/card"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon name="card" className="h-3.5 w-3.5" />
                Оплати карткою
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* What is running right now */}
      <section className="rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold text-text">Активна реклама</h2>
            <p className="mt-0.5 text-xs text-text-muted">
              {promotionsLoading
                ? 'Завантаження…'
                : `${activeRows.length} ${plural(activeRows.length, 'діє', 'діють', 'діють')} зараз · VIP ${vipActive} · ТОП ${topActive} · сплачено ${money(earned)}`}
            </p>
          </div>
          <button
            type="button"
            onClick={loadPromotions}
            disabled={promotionsLoading}
            className="rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            Оновити
          </button>
        </div>

        {promotionsLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl border border-line bg-bg/60" />
            ))}
          </div>
        ) : !rows.length ? (
          <div className="px-6 py-12 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
              <AdminIcon name="promote" className="h-5 w-5" />
            </span>
            <p className="mt-4 font-serif text-lg font-bold text-text">Реклами ще немає</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
              Коли продавець підніме своє об’явлення в VIP або ТОП, воно з’явиться тут — з ціною, терміном
              і можливістю зняти його достроково.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((row) => {
              const meta = TIER_META[row.tier]
              const status = STATUS_LABEL[row.status]
              const busy = busyId === row.id
              return (
                <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3 sm:px-5">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${meta.tile}`}>
                    <AdminIcon paths={meta.icon} className="h-4 w-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-text">{row.name}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.chip}`}>
                        {meta.title}
                      </span>
                      <StatusChip tone={chipTone(status.tone)} plain>
                        {status.label}
                      </StatusChip>
                    </div>
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      {money(row.price)}
                      {row.endAt ? ` · до ${dateOnly(row.endAt)}` : ''}
                      {row.createdAt ? ` · куплено ${dateOnly(row.createdAt)}` : ''}
                    </p>
                  </div>

                  {row.status === 'active' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => revoke(row)}
                      className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                    >
                      {busy ? '…' : 'Зняти'}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
