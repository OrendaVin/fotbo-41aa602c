import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  listTopupPromotions,
  listWalletTransactions,
  listWallets,
  createTopupPromotion,
  updateTopupPromotion,
  removeTopupPromotion,
  activateTopupPromotion,
  deactivateTopupPromotion,
} from '../../services/walletApi.js'
import {
  bonusFor,
  creditedAmount,
  money,
  promotionEndLabel,
  promotionLive,
  promotionTerms,
} from '../../lib/wallet.js'
import { formatDateUk, formatDateTimeUk } from '../../lib/format.js'
import { getPromotionSettings } from '../../services/settingsApi.js'
import { topupBonusTerms } from '../../lib/promotions.js'
import { AdminIcon, TONE_CLASSES, plural } from './adminNav.js'

// «Акції для поповнення» — the owner's own bonus campaigns.
//
// One promotion runs at a time: switching one on switches the rest off, and the
// server enforces that in the same write (see deactivateOtherPromotions in
// server.js). While a promotion is live, every buyer sees it in their cabinet
// and in the top-up form, and the bonus is credited by the server — never by
// the form, so the amount can not be forged.
//
// The screen is a list plus one form: the form creates a new campaign or edits
// the one that is open. The preview at the bottom of the form shows exactly
// what a buyer will read, and what a 100 ₴ top-up would put on the balance.

const EMPTY_FORM = {
  title: '',
  description: '',
  bonusType: 'percent',
  bonusValue: '',
  minTopup: '',
  maxBonus: '',
  startsAt: '',
  endsAt: '',
}

/** A date input wants YYYY-MM-DD; the record may hold a full ISO moment. */
const toDateInput = (value) => {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 10)
  return date.toISOString().slice(0, 10)
}

/** The form's values, from a record (or the empty form). */
const formFrom = (promotion) =>
  promotion
    ? {
        title: promotion.title || '',
        description: promotion.description || '',
        bonusType: promotion.bonusType === 'fixed' ? 'fixed' : 'percent',
        bonusValue: promotion.bonusValue ?? '',
        minTopup: promotion.minTopup ?? '',
        maxBonus: promotion.maxBonus ?? '',
        startsAt: toDateInput(promotion.startsAt),
        endsAt: toDateInput(promotion.endsAt),
      }
    : { ...EMPTY_FORM }

/** What the form will save — the same shape the server validates. */
const payloadFrom = (form) => ({
  title: form.title.trim(),
  description: form.description.trim(),
  bonusType: form.bonusType,
  bonusValue: Number(form.bonusValue) || 0,
  minTopup: Number(form.minTopup) || 0,
  maxBonus: Number(form.maxBonus) || 0,
  startsAt: form.startsAt || '',
  endsAt: form.endsAt || '',
})

function Chip({ label, tone = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      }`}
    >
      {label}
    </span>
  )
}

/** One number of the strip above the list — what the campaigns cost and what
 *  the buyers' balances hold right now. */
function StatTile({ label, value, hint, tone = 'neutral' }) {
  const accent =
    tone === 'live'
      ? 'border-buy/30 bg-buy/5'
      : tone === 'money'
        ? 'border-warn/30 bg-warn/10'
        : 'border-line bg-surface'
  return (
    <div className={`rounded-2xl border p-4 ${accent}`}>
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">{label}</p>
      <p className="mt-1.5 font-serif text-xl font-extrabold leading-tight tracking-tight text-text">
        {value}
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-text-muted">{hint}</p>
    </div>
  )
}

const inputClass =
  'mt-1.5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

const labelClass = 'block text-sm font-semibold text-text'

/** Why a campaign is or is not reaching buyers right now. A switched-on
 *  campaign can still be waiting for its start date or already past its end —
 *  the owner needs to see which, or «Вимкнена» would be a lie. */
function statusOf(promotion) {
  if (promotion.active === false) return { label: 'Вимкнена', tone: 'muted' }
  const now = Date.now()
  const starts = promotion.startsAt ? new Date(promotion.startsAt).getTime() : 0
  const ends = promotion.endsAt ? new Date(promotion.endsAt).getTime() : 0
  if (Number.isFinite(ends) && ends > 0 && ends < now) return { label: 'Завершилась', tone: 'danger' }
  if (Number.isFinite(starts) && starts > now) return { label: 'Запланована', tone: 'new' }
  return { label: 'Працює', tone: 'done' }
}

/** The buyer's banner, drawn exactly as the cabinet draws it — so the owner
 *  sees the campaign before switching it on. */
function PreviewBanner({ promotion }) {
  if (!promotion) return null
  const terms = promotionTerms(promotion)
  const end = promotionEndLabel(promotion)
  return (
    <div className="rounded-2xl border border-warn/30 bg-warn/10 p-4">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-warn/15 text-warn">
          <AdminIcon paths={['M12 3v18', 'M17 8H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6']} className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-warn">{promotion.title || 'Назва акції'}</p>
          <p className="mt-0.5 text-xs font-semibold text-warn">{terms}</p>
          {promotion.description && (
            <p className="mt-1 text-xs leading-relaxed text-warn">{promotion.description}</p>
          )}
          {end && <p className="mt-1 text-[11px] font-semibold text-warn">{end}</p>}
        </div>
      </div>
      <p className="mt-3 rounded-lg bg-white/70 px-3 py-2 text-[11px] leading-relaxed text-warn">
        Так покупець побачить акцію у своєму кабінеті та у формі поповнення.
      </p>
    </div>
  )
}

export default function TopupPromotionsPanel() {
  const [promotions, setPromotions] = useState([])
  // The money side of the same story: what the campaigns have paid out, and how
  // much sits on the buyers' balances right now.
  const [transactions, setTransactions] = useState([])
  const [wallets, setWallets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [editingId, setEditingId] = useState('')
  const [form, setForm] = useState({ ...EMPTY_FORM })
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [busyId, setBusyId] = useState('')
  // The base bonus (one percentage for every top-up) is set on the «Просування»
  // screen, not here — this line says what it is right now, so the owner never
  // wonders which of the two places is in charge.
  const [baseBonus, setBaseBonus] = useState('')

  const reload = useCallback(() => {
    setLoading(true)
    Promise.all([
      listTopupPromotions(),
      // The bonus rows of the balance history say what a campaign has actually
      // cost. A failure here must never hide the promotions themselves, so both
      // reads fall back to an empty list on their own.
      listWalletTransactions().catch(() => []),
      listWallets().catch(() => []),
    ])
      .then(([rows, movements, balances]) => {
        setPromotions(Array.isArray(rows) ? rows : [])
        setTransactions(Array.isArray(movements) ? movements : [])
        setWallets(Array.isArray(balances) ? balances : [])
        setError('')
      })
      .catch((err) => setError(String(err.message || err)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(reload, [reload])

  useEffect(() => {
    let alive = true
    getPromotionSettings().then((settings) => {
      if (alive) setBaseBonus(topupBonusTerms(settings))
    })
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 7000)
    return () => clearTimeout(timer)
  }, [notice])

  const live = useMemo(() => promotions.find((promotion) => promotionLive(promotion)) || null, [promotions])
  const editing = useMemo(
    () => promotions.find((promotion) => String(promotion.id) === String(editingId)) || null,
    [promotions, editingId]
  )

  // What each campaign has actually paid out. A bonus row carries the id of the
  // promotion that produced it; rows written before that field existed only
  // carry the campaign's name in the description, so both are matched.
  const bonusStats = useMemo(() => {
    const map = new Map()
    for (const row of transactions) {
      if (row.type !== 'bonus') continue
      const keys = new Set()
      if (row.promotionId) keys.add(String(row.promotionId))
      const description = String(row.description || '')
      for (const promotion of promotions) {
        if (promotion.title && description.includes(promotion.title)) keys.add(String(promotion.id))
      }
      for (const key of keys) {
        const current = map.get(key) || { count: 0, sum: 0 }
        map.set(key, { count: current.count + 1, sum: current.sum + (Number(row.amount) || 0) })
      }
    }
    return map
  }, [transactions, promotions])

  const bonusTotal = useMemo(() => {
    const rows = transactions.filter((row) => row.type === 'bonus')
    return {
      count: rows.length,
      sum: rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
    }
  }, [transactions])

  const balanceTotal = useMemo(
    () => wallets.reduce((sum, wallet) => sum + (Number(wallet.balance) || 0), 0),
    [wallets]
  )

  const switchedOn = useMemo(
    () => promotions.filter((promotion) => promotion.active !== false).length,
    [promotions]
  )

  const set = (name) => (event) => setForm((prev) => ({ ...prev, [name]: event.target.value }))

  function startCreate() {
    setEditingId('')
    setForm({ ...EMPTY_FORM })
    setFormError('')
  }

  function startEdit(promotion) {
    setEditingId(promotion.id)
    setForm(formFrom(promotion))
    setFormError('')
  }

  async function submit(event) {
    event.preventDefault()
    setFormError('')
    const payload = payloadFrom(form)

    if (payload.title.length < 3) {
      setFormError('Вкажіть назву акції — її побачить покупець.')
      return
    }
    if (!(payload.bonusValue > 0)) {
      setFormError('Вкажіть розмір бонусу — число більше нуля.')
      return
    }
    if (payload.bonusType === 'percent' && payload.bonusValue > 100) {
      setFormError('Відсоток бонусу не може бути більшим за 100.')
      return
    }
    if (payload.startsAt && payload.endsAt && payload.endsAt < payload.startsAt) {
      setFormError('Дата закінчення раніша за дату початку — перевірте період акції.')
      return
    }

    setSaving(true)
    try {
      if (editing) {
        await updateTopupPromotion(editing.id, { ...editing, ...payload })
        setNotice('Акцію збережено. Покупці бачать нові умови одразу.')
      } else {
        await createTopupPromotion({ ...payload, active: false })
        setNotice('Акцію створено. Увімкніть перемикач, щоб покупці її побачили.')
      }
      startCreate()
      reload()
    } catch (err) {
      setFormError(String(err.message || err))
    }
    setSaving(false)
  }

  async function toggle(promotion) {
    // The switch follows the stored flag, not whether the campaign is reaching
    // buyers right now: an expired one is still switched on, and pressing the
    // button must turn it off rather than re-activate it.
    const isOn = promotion.active !== false
    setBusyId(promotion.id)
    try {
      if (isOn) {
        await deactivateTopupPromotion(promotion.id)
        setNotice('Акцію вимкнено — покупці більше не бачать бонус, і він не зараховується.')
      } else {
        await activateTopupPromotion(promotion.id)
        setNotice('Акцію увімкнено. Покупці бачать її в кабінеті та у формі поповнення.')
      }
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  async function remove(promotion) {
    setBusyId(promotion.id)
    try {
      await removeTopupPromotion(promotion.id)
      if (String(editingId) === String(promotion.id)) startCreate()
      setNotice('Акцію видалено.')
      reload()
    } catch (err) {
      setNotice(String(err.message || err))
    }
    setBusyId('')
  }

  // What the form is about to save, as a buyer would read it.
  const preview = useMemo(() => {
    const payload = payloadFrom(form)
    if (!payload.title && !payload.bonusValue) return null
    return payload
  }, [form])

  // «Поповнення 100 ₴ → 110 ₴ на балансі» — the example under the form.
  const example = useMemo(() => {
    const payload = payloadFrom(form)
    if (!(payload.bonusValue > 0)) return null
    const sample = Math.max(100, payload.minTopup || 0)
    const { bonus, credited } = creditedAmount(sample, payload)
    return { sample, bonus, credited }
  }, [form])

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
        <span className="font-semibold text-text">Акції для поповнення</span>
      </nav>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            Акції для поповнення
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-text-muted">
            Бонуси за поповнення балансу. Увімкнена акція показується покупцям у кабінеті та у формі
            поповнення, а бонус зараховується автоматично разом із поповненням. Одночасно працює лише
            одна акція — коли вмикаєте нову, попередня вимикається сама.
          </p>
          <p className="mt-2 text-xs text-text-muted">
            {loading
              ? 'Завантаження…'
              : `${promotions.length} ${plural(promotions.length, 'акція', 'акції', 'акцій')} у списку · ${switchedOn} ${plural(switchedOn, 'увімкнена', 'увімкнені', 'увімкнено')}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/wallets"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="card" className="h-4 w-4" />
            Гаманці покупців
          </Link>
          <Link
            to="/admin/walletTransactions"
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="orders" className="h-4 w-4" />
            Історія балансу
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm font-medium text-primary">
          {notice}
        </p>
      )}

      {/* Where the base bonus lives. Campaigns on this screen are extra offers
          with their own terms; the simple «+2 % на будь-яке поповнення» is one
          switch on the «Просування» screen. */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
          <AdminIcon name="promote" className="h-4 w-4" />
        </span>
        <p className="min-w-0 flex-1 text-xs leading-relaxed text-text-muted">
          {baseBonus
            ? `Базовий бонус «${baseBonus}» діє для всіх поповнень — він вмикається на екрані «Реклама», там же ціни й терміни VIP і ТОП.`
            : 'Базовий бонус за поповнення зараз вимкнено — увімкнути його можна на екрані «Реклама», там же ціни й терміни VIP і ТОП.'}
        </p>
        <Link
          to="/admin/promotions/settings"
          className="shrink-0 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
        >
          Відкрити «Реклама»
        </Link>
      </div>

      {/* The three numbers the owner asks for first: is a campaign running, what
          has it cost, and how much money the buyers hold. */}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile
          label="Працює зараз"
          value={loading ? '…' : live ? live.title : 'Жодна акція'}
          hint={
            loading
              ? 'Завантаження…'
              : live
                ? promotionTerms(live)
                : 'Покупці не бачать бонусів — увімкніть акцію нижче'
          }
          tone={live ? 'live' : 'neutral'}
        />
        <StatTile
          label="Бонусів видано"
          value={loading ? '…' : money(bonusTotal.sum)}
          hint={
            loading
              ? 'Завантаження…'
              : bonusTotal.count
                ? `${bonusTotal.count} ${plural(bonusTotal.count, 'зарахування', 'зарахування', 'зарахувань')} на баланси покупців`
                : 'Ще жодного бонусу не зараховували'
          }
          tone="money"
        />
        <StatTile
          label="На балансах покупців"
          value={loading ? '…' : money(balanceTotal)}
          hint={
            loading
              ? 'Завантаження…'
              : `${wallets.length} ${plural(wallets.length, 'гаманець', 'гаманці', 'гаманців')} · ${switchedOn} ${plural(switchedOn, 'акція увімкнена', 'акції увімкнені', 'акцій увімкнено')}`
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[400px_1fr] lg:items-start">
        {/* The form — create a campaign, or edit the one that is open */}
        <form onSubmit={submit} className="rounded-2xl border border-line bg-surface p-4 sm:p-5 lg:sticky lg:top-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">
                {editing ? 'Редагування акції' : 'Нова акція'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-text-muted">
                {editing
                  ? 'Зміни побачать покупці одразу після збереження.'
                  : 'Створіть акцію, а потім увімкніть її перемикачем у списку.'}
              </p>
            </div>
            {editing && (
              <button
                type="button"
                onClick={startCreate}
                className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                Нова
              </button>
            )}
          </div>

          {/* The switch of the campaign that is open. It goes through the same
              activate/deactivate routes as the list, so switching one on always
              switches the others off — the rule can not be bypassed by saving
              the form. */}
          {editing && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-bg/60 px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-text">Акція увімкнена</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-text-muted">
                  {editing.active !== false
                    ? 'Покупці бачать бонус у кабінеті та у формі поповнення.'
                    : 'Покупці не бачать цю акцію — бонус не зараховується.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={editing.active !== false}
                aria-label="Акція увімкнена"
                disabled={busyId === editing.id}
                onClick={() => toggle(editing)}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                  editing.active !== false ? 'bg-buy' : 'bg-text-muted/30'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                    editing.active !== false ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          )}

          <label htmlFor="promo-title" className={`${labelClass} mt-4`}>
            Назва акції
          </label>
          <input
            id="promo-title"
            value={form.title}
            onChange={set('title')}
            placeholder="+10% на поповнення балансу"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-text-muted">Цей рядок покупець бачить першим.</p>

          <label htmlFor="promo-description" className={`${labelClass} mt-3`}>
            Опис
          </label>
          <textarea
            id="promo-description"
            rows={3}
            value={form.description}
            onChange={set('description')}
            placeholder="Поповніть баланс від 100 ₴ — і отримайте 10% зверху. Бонус можна витратити на рекламу своїх об’явлень."
            className={inputClass}
          />

          {/* Bonus type — a segmented switch, so the two options are obvious */}
          <span className={`${labelClass} mt-3`}>Тип бонусу</span>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-bg/60 p-1">
            {[
              { value: 'percent', label: 'Відсоток', hint: '+10%' },
              { value: 'fixed', label: 'Фіксована сума', hint: '+50 ₴' },
            ].map((option) => {
              const active = form.bonusType === option.value
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, bonusType: option.value }))}
                  className={`rounded-lg px-2 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-primary text-white shadow-sm shadow-primary/20'
                      : 'text-text-muted hover:bg-surface hover:text-primary'
                  }`}
                >
                  {option.label}
                  <span className={`ml-1 ${active ? 'text-white/80' : 'text-text-muted/70'}`}>{option.hint}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="promo-value" className={labelClass}>
                {form.bonusType === 'percent' ? 'Відсоток бонусу' : 'Сума бонусу (грн)'}
              </label>
              <input
                id="promo-value"
                type="number"
                min="1"
                max={form.bonusType === 'percent' ? 100 : undefined}
                value={form.bonusValue}
                onChange={set('bonusValue')}
                placeholder={form.bonusType === 'percent' ? '10' : '50'}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="promo-min" className={labelClass}>
                Мінімальне поповнення (грн)
              </label>
              <input
                id="promo-min"
                type="number"
                min="0"
                value={form.minTopup}
                onChange={set('minTopup')}
                placeholder="100"
                className={inputClass}
              />
            </div>
          </div>
          <p className="mt-1 text-[11px] text-text-muted">
            Бонус діє від цієї суми. Порожньо або 0 — бонус на будь-яке поповнення.
          </p>

          <label htmlFor="promo-max" className={`${labelClass} mt-3`}>
            Максимальний бонус (грн)
          </label>
          <input
            id="promo-max"
            type="number"
            min="0"
            value={form.maxBonus}
            onChange={set('maxBonus')}
            placeholder="500"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-text-muted">
            Обмеження зверху, щоб велике поповнення не дало завеликий бонус. 0 — без обмеження.
          </p>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="promo-start" className={labelClass}>
                Початок
              </label>
              <input
                id="promo-start"
                type="date"
                value={form.startsAt}
                onChange={set('startsAt')}
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="promo-end" className={labelClass}>
                Кінець
              </label>
              <input
                id="promo-end"
                type="date"
                value={form.endsAt}
                onChange={set('endsAt')}
                className={inputClass}
              />
            </div>
          </div>
          <p className="mt-1 text-[11px] text-text-muted">
            Порожні дати — акція діє від увімкнення і без обмеження в часі.
          </p>

          {example && (
            <p className="mt-3 rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs leading-relaxed text-text">
              Поповнення {money(example.sample)} → на баланс{' '}
              <span className="font-bold text-buy">{money(example.credited)}</span>
              {example.bonus > 0 ? ` (бонус ${money(example.bonus)})` : ''}
            </p>
          )}

          {formError && (
            <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
              {formError}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
            >
              {saving ? 'Зберігаємо…' : editing ? 'Зберегти зміни' : 'Створити акцію'}
            </button>
            {editing && (
              <button
                type="button"
                onClick={startCreate}
                className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                Скасувати
              </button>
            )}
          </div>

          {preview && (
            <div className="mt-4">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-text-muted">
                Як побачить покупець
              </p>
              <PreviewBanner promotion={preview} />
            </div>
          )}
        </form>

        {/* The list */}
        <div className="space-y-3">
          {loading ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-surface" />
              ))}
            </div>
          ) : !promotions.length ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-14 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-warn/15 text-warn">
                <AdminIcon paths={['M12 3v18', 'M17 8H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6']} className="h-5 w-5" />
              </span>
              <p className="mt-4 font-serif text-lg font-bold text-text">Акцій ще немає</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
                Створіть першу акцію формою ліворуч — наприклад «+10% на поповнення від 100 ₴». Поки
                акцію не увімкнено, покупці її не бачать.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {promotions.map((promotion) => {
                const isLive = promotionLive(promotion)
                const isOn = promotion.active !== false
                const status = statusOf(promotion)
                const busy = busyId === promotion.id
                const isEditing = String(editingId) === String(promotion.id)
                const end = promotionEndLabel(promotion)
                const sample = Math.max(100, Number(promotion.minTopup) || 0)
                const bonus = bonusFor(promotion, sample)
                return (
                  <li
                    key={promotion.id}
                    className={`rounded-2xl border bg-surface p-4 transition-colors ${
                      isEditing ? 'border-primary/50 ring-2 ring-primary/10' : 'border-line'
                    }`}
                  >
                    <div className="flex flex-wrap items-start gap-3">
                      <span
                        className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${
                          isLive ? 'bg-buy/10 text-buy' : 'bg-text-muted/10 text-text-muted'
                        }`}
                      >
                        <AdminIcon
                          paths={['M12 3v18', 'M17 8H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6']}
                          className="h-4 w-4"
                        />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {isLive && (
                            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-buy/70" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-buy" />
                            </span>
                          )}
                          <span className="text-sm font-bold text-text">{promotion.title}</span>
                          <Chip label={status.label} tone={status.tone} />
                          <Chip
                            label={promotion.bonusType === 'fixed' ? 'Фіксована сума' : 'Відсоток'}
                            tone="muted"
                          />
                        </div>

                        <p className="mt-1 text-xs font-semibold text-text">{promotionTerms(promotion)}</p>
                        {promotion.description && (
                          <p className="mt-1 text-xs leading-relaxed text-text-muted">{promotion.description}</p>
                        )}

                        <p className="mt-1.5 text-[11px] text-text-muted">
                          Поповнення {money(sample)} → {money(sample + bonus)} на балансі
                          {promotion.maxBonus ? ` · максимум бонусу ${money(promotion.maxBonus)}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] font-semibold text-text-muted">
                          {(() => {
                            const stats = bonusStats.get(String(promotion.id))
                            if (!stats?.count) return 'Бонусів ще не видано'
                            return `Видано бонусів: ${stats.count} ${plural(stats.count, 'раз', 'рази', 'разів')} · ${money(stats.sum)}`
                          })()}
                        </p>
                        <p className="mt-0.5 text-[11px] text-text-muted">
                          {promotion.startsAt ? `З ${formatDateUk(promotion.startsAt)}` : 'Без дати початку'}
                          {end ? ` · ${end}` : ' · без дати кінця'}
                          {promotion.createdAt ? ` · створено ${formatDateTimeUk(promotion.createdAt)}` : ''}
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => toggle(promotion)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            isOn
                              ? 'border border-line bg-surface text-text hover:border-primary/40 hover:text-primary'
                              : 'bg-buy text-white hover:brightness-110'
                          }`}
                        >
                          {busy ? '…' : isOn ? 'Вимкнути' : 'Увімкнути'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => startEdit(promotion)}
                          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                        >
                          Редагувати
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => remove(promotion)}
                          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-1.5 text-xs font-semibold text-danger transition hover:bg-danger/15 disabled:opacity-50"
                        >
                          Видалити
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {/* How the money moves — one short explanation, so the owner knows
              where to look when a buyer asks about a bonus. */}
          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="font-serif text-base font-bold text-text">Як це працює</h2>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-text-muted">
              <li>
                • Покупець поповнює баланс у своєму кабінеті — бонус зараховується одразу, окремим
                записом в історії.
              </li>
              <li>
                • Бонус рахує сервер, а не форма: суму не можна підмінити з браузера.
              </li>
              <li>
                • Одночасно працює лише одна акція. Увімкнення нової вимикає попередню.
              </li>
              <li>
                • Вимкнена акція зникає з кабінету покупця, але залишається тут — її можна увімкнути
                знову.
              </li>
              <li>
                • Скільки бонусів уже видано, видно в «Історії балансу» — записи типу «Бонус», а під
                кожною акцією тут стоїть її власна сума виплат.
              </li>
            </ul>
            <p className="mt-3 text-[11px] text-text-muted">
              {promotions.length
                ? `${promotions.length} ${plural(promotions.length, 'акція', 'акції', 'акцій')} у списку`
                : 'Список порожній'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
