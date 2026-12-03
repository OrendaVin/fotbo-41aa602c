import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list, patch } from '../../services/api.js'
import { adminCreatePlan, adminUpdatePlan } from '../../services/tariffsApi.js'
import {
  SERVICE_PLACEMENTS,
  bundledSlotsLabel,
  listingsLabel,
  normalizePromotionService,
  normalizeTariffPlan,
  planPriceLabel,
  placementLabel,
  promotionServicesOf,
  serviceDaysLabel,
  tariffPlansOf,
} from '../../lib/tariffs.js'
import { AdminIcon, TONE_CLASSES, dateTime, money, plural } from './adminNav.js'
import { PageHead } from '../../components/layout/PageShell.jsx'
import TariffsOverview from './TariffsOverview.jsx'

// «Тарифи та просування» — the owner's money screen.
//
// Two collections live behind it (seeded by scripts/seed-tariffs.mjs and
// described in admin.config.json):
//   • tariffPlans      — the packages a seller buys: how many listings, how many
//                        VIP/ТОП placements are bundled, and the price;
//   • promotionServices — the single paid services sold on top of a package.
//
// The owner changes a price here and presses «Зберегти»: the row is patched in
// db.json, and the public page (src/features/tariffs/TariffsPage.jsx) reads the
// same numbers on its next visit — there is no second copy of a price anywhere.
// A package or a service is CREATED and DELETED in the generic list, which this
// screen links to; here every existing row is edited in place, and the switches
// that decide what is on sale sit one click away.

const INPUT =
  'mt-0.5 w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-text transition-colors focus:border-primary focus:outline-none'

/** Tell the panel shell that the price list changed — its pinned block counts
 *  the packages on sale (see AdminApp.jsx). */
function broadcastTariffChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('market:tariff-changed'))
}

const toInt = (value, fallback = 0) => {
  const parsed = Math.round(Number(value))
  return Number.isFinite(parsed) ? Math.max(0, parsed) : fallback
}

const toLines = (value) =>
  String(value ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

const PAY_METHOD_LABELS = {
  balance: 'З балансу',
  card: 'Карткою',
  admin: 'Нараховано вручну',
}

const PURCHASE_STATUS = {
  paid: { label: 'Оплачено', tone: 'done' },
  pending: { label: 'Чекає оплати', tone: 'new' },
  cancelled: { label: 'Скасовано', tone: 'danger' },
  refunded: { label: 'Повернено', tone: 'progress' },
}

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

function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block text-[9.5px] font-bold uppercase tracking-[0.13em] text-text-muted">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-[10px] leading-snug text-text-muted">{hint}</span>}
    </label>
  )
}

/** A pill switch: the same shape for every on/off decision in the screen. */
function Toggle({ on, label, onClick, disabled = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
        on ? 'border-buy/30 bg-buy/10 text-buy' : 'border-line bg-bg text-text-muted hover:text-text'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-buy' : 'bg-text-muted/50'}`} />
      {label}
    </button>
  )
}

// ---------------------------------------------------------------------------
// One package, opened for editing
// ---------------------------------------------------------------------------
// What a brand-new package starts from: every field present, so the editor can
// be the SAME form that edits a live package — one screen to learn, one shape of
// numbers, one place a price can be typed.
const NEW_PLAN = {
  id: '',
  name: '',
  tagline: '',
  price: 0,
  listings: 5,
  durationDays: 30,
  vipCount: 0,
  topCount: 0,
  placementDays: 0,
  priority: false,
  sortOrder: 99,
  features: [],
  isPopular: false,
  active: true,
}

function PlanEditor({ plan, busy, onSave, onCancel, saveLabel = 'Зберегти пакет' }) {
  const [draft, setDraft] = useState(() => ({
    name: plan.name,
    tagline: plan.tagline,
    price: String(plan.price),
    listings: String(plan.listings),
    // What the package hands over when it is paid. VIP and ТОП are counted
    // separately because the buyer is promised them by name, and the term of the
    // package is its own number: a 30-day package can give a 7-day placement.
    durationDays: String(plan.durationDays),
    vipCount: String(plan.vipCount),
    topCount: String(plan.topCount),
    placementDays: String(plan.placementDays),
    priority: plan.priority,
    sortOrder: String(plan.sortOrder),
    features: plan.features.join('\n'),
    isPopular: plan.isPopular,
    active: plan.active,
  }))

  const bind = (key) => ({
    value: draft[key],
    onChange: (event) => setDraft((prev) => ({ ...prev, [key]: event.target.value })),
  })

  return (
    <div className="mt-2 rounded-lg border border-primary/25 bg-primary/[0.04] p-2.5 sm:p-3">
      {/* Four columns of small fields: identity and price first, then the three
          numbers the package hands over, then the switches. Everything fits one
          screen of a laptop — the owner edits a price without scrolling past a
          wall of inputs. */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-2 sm:grid-cols-3 xl:grid-cols-4">
        <Field label="Назва пакета" hint="Як побачить продавець: FREE, START…" className="col-span-2 sm:col-span-1">
          <input type="text" className={INPUT} {...bind('name')} />
        </Field>
        <Field label="Ціна, ₴" hint="0 — безкоштовно">
          <input type="number" min="0" step="1" className={INPUT} {...bind('price')} />
        </Field>
        <Field label="Об’явлень" hint="нарахується після оплати">
          <input type="number" min="0" step="1" className={INPUT} {...bind('listings')} />
        </Field>
        <Field label="Термін, днів" hint="0 — без обмеження">
          <input type="number" min="0" step="1" className={INPUT} {...bind('durationDays')} />
        </Field>
        <Field label="VIP-розміщень" hint="разом із пакетом">
          <input type="number" min="0" step="1" className={INPUT} {...bind('vipCount')} />
        </Field>
        <Field label="ТОП-розміщень" hint="разом із пакетом">
          <input type="number" min="0" step="1" className={INPUT} {...bind('topCount')} />
        </Field>
        <Field label="Днів на розміщення" hint="термін одного VIP або ТОП">
          <input type="number" min="0" step="1" className={INPUT} {...bind('placementDays')} />
        </Field>
        <Field label="Порядок" hint="менше — лівіше">
          <input type="number" min="0" step="1" className={INPUT} {...bind('sortOrder')} />
        </Field>
        <Field label="Короткий підпис" hint="один рядок під назвою" className="col-span-2 sm:col-span-1">
          <input type="text" className={INPUT} {...bind('tagline')} />
        </Field>
        <Field
          label="Що входить у пакет"
          hint="Один пункт у рядку — на картці вони стануть списком із галочками."
          className="col-span-2 sm:col-span-3 xl:col-span-4"
        >
          <textarea rows={3} className={INPUT} {...bind('features')} />
        </Field>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Toggle
          on={draft.active}
          label={draft.active ? 'На продажу' : 'Знято з продажу'}
          onClick={() => setDraft((prev) => ({ ...prev, active: !prev.active }))}
        />
        <Toggle
          on={draft.isPopular}
          label={draft.isPopular ? 'Рекомендований' : 'Звичайний пакет'}
          onClick={() => setDraft((prev) => ({ ...prev, isPopular: !prev.isPopular }))}
        />
        <Toggle
          on={draft.priority}
          label={draft.priority ? 'Пріоритетне просування' : 'Без пріоритету'}
          onClick={() => setDraft((prev) => ({ ...prev, priority: !prev.priority }))}
        />
        <span className="text-[10px] leading-snug text-text-muted">
          Рекомендований пакет стоїть на сторінці піднятим і може бути лише один. Пріоритетне просування видно в
          умовах пакета й у рахунку на оплату.
        </span>
      </div>

      <div className="mt-2.5 flex flex-col-reverse gap-1.5 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-text-muted transition-colors hover:border-text/30 hover:text-text disabled:opacity-50"
        >
          Скасувати
        </button>
        <button
          type="button"
          onClick={() => onSave(plan, draft)}
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[12px] font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
        >
          {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          {saveLabel}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// One paid service, opened for editing
// ---------------------------------------------------------------------------
function ServiceEditor({ service, busy, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => ({
    name: service.name,
    description: service.description,
    placement: service.placement,
    durationDays: String(service.durationDays),
    price: String(service.price),
    sortOrder: String(service.sortOrder),
    active: service.active,
  }))

  const bind = (key) => ({
    value: draft[key],
    onChange: (event) => setDraft((prev) => ({ ...prev, [key]: event.target.value })),
  })

  return (
    <div className="mt-2 rounded-lg border border-primary/25 bg-primary/[0.04] p-2.5 sm:p-3">
      <div className="grid grid-cols-2 gap-x-2 gap-y-2 sm:grid-cols-3 xl:grid-cols-4">
        <Field label="Назва послуги" className="col-span-2">
          <input type="text" className={INPUT} {...bind('name')} />
        </Field>
        <Field label="Ціна, ₴">
          <input type="number" min="0" step="1" className={INPUT} {...bind('price')} />
        </Field>
        <Field label="Термін, днів" hint="після оплати">
          <input type="number" min="1" step="1" className={INPUT} {...bind('durationDays')} />
        </Field>
        <Field label="Місце показу" hint="де стоїть об’явлення">
          <select className={INPUT} {...bind('placement')}>
            {SERVICE_PLACEMENTS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Порядок" hint="у таблиці послуг">
          <input type="number" min="0" step="1" className={INPUT} {...bind('sortOrder')} />
        </Field>
        <Field label="Опис" hint="рядок, який читає продавець" className="col-span-2 sm:col-span-3 xl:col-span-4">
          <textarea rows={2} className={INPUT} {...bind('description')} />
        </Field>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Toggle
          on={draft.active}
          label={draft.active ? 'На продажу' : 'Знято з продажу'}
          onClick={() => setDraft((prev) => ({ ...prev, active: !prev.active }))}
        />
        <span className="text-[10px] leading-snug text-text-muted">
          Вимкнена послуга зникає зі сторінки тарифів, і продавець не може її купити.
        </span>
      </div>

      <div className="mt-2.5 flex flex-col-reverse gap-1.5 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-text-muted transition-colors hover:border-text/30 hover:text-text disabled:opacity-50"
        >
          Скасувати
        </button>
        <button
          type="button"
          onClick={() => onSave(service, draft)}
          disabled={busy}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[12px] font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
        >
          {busy && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          Зберегти послугу
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// The log of what was bought
// ---------------------------------------------------------------------------
function PurchaseLog({ purchases }) {
  const sorted = useMemo(
    () => [...purchases].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
    [purchases],
  )
  const shown = sorted.slice(0, 6)
  const paid = sorted.filter((row) => String(row.status || '') === 'paid')
  const earned = paid.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)

  return (
    <section className="ledger-panel p-3.5 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-serif text-base font-extrabold tracking-tight text-text">Останні покупки</h2>
          <p className="mt-0.5 text-[11px] leading-snug text-text-muted">
            Хто і що купив: пакет чи послугу, за скільки і як оплатив.{' '}
            <strong className="text-text">
              {paid.length} {plural(paid.length, 'оплачена покупка', 'оплачені покупки', 'оплачених покупок')} на {money(earned)}
            </strong>
            .
          </p>
        </div>
        <Link
          to="/admin/tariffPurchases"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
        >
          Усі покупки
          <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3 w-3" />
        </Link>
      </div>

      {shown.length === 0 ? (
        <p className="mt-3 rounded-lg border border-dashed border-line bg-bg/60 px-3 py-5 text-center text-[12.5px] text-text-muted">
          Покупок ще немає. Щойно продавець купить пакет або просування, запис з’явиться тут.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {shown.map((row) => {
            const status = PURCHASE_STATUS[String(row.status || '')] || { label: '—', tone: 'neutral' }
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <AdminIcon paths={row.kind === 'service' ? ['M12 19V5', 'M5 12l7-7 7 7', 'M4 21h16'] : ['M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0l-7.4-7.4a2 2 0 0 1-.6-1.4V4a1 1 0 0 1 1-1h7.8a2 2 0 0 1 1.4.6l7.2 7.2a2 2 0 0 1 0 2.6z', 'M7.8 7.8h.01']} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-semibold text-text">
                    {row.itemLabel || row.kindLabel || 'Покупка'}
                  </span>
                  <span className="block truncate text-[10.5px] text-text-muted">
                    {row.userName || row.userEmail || 'Покупець'}
                    {row.createdAt ? ` · ${dateTime(row.createdAt)}` : ''}
                    {row.paymentMethod ? ` · ${PAY_METHOD_LABELS[row.paymentMethod] || row.paymentMethod}` : ''}
                  </span>
                </span>
                <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-price">{money(row.amount)}</span>
                <Chip label={status.label} tone={status.tone} />
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------
export default function TariffsPanel() {
  const [plans, setPlans] = useState([])
  const [services, setServices] = useState([])
  const [purchases, setPurchases] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  const [busy, setBusy] = useState('')
  const [openPlan, setOpenPlan] = useState('')
  const [openService, setOpenService] = useState('')
  // A new package is written in the same editor a live one is edited in — so a
  // package created here is priced, normalised and journalled exactly like one
  // edited a minute later, instead of being typed into a generic record form.
  const [creating, setCreating] = useState(false)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const [planRows, serviceRows, purchaseRows] = await Promise.all([
        list('tariffPlans'),
        list('promotionServices'),
        // The log is admin-only, and a fresh project may not have it yet — a
        // missing log must never take the prices off the screen.
        list('tariffPurchases').catch(() => []),
      ])
      setPlans(tariffPlansOf(planRows, { includeInactive: true }))
      setServices(promotionServicesOf(serviceRows, { includeInactive: true }))
      setPurchases(Array.isArray(purchaseRows) ? purchaseRows : [])
      setError('')
    } catch (err) {
      if (!silent) setError(err.message || 'Не вдалося завантажити тарифи')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function savePlan(plan, draft) {
    setBusy(`plan:${plan.id}`)
    setNotice(null)
    try {
      const payload = {
        name: draft.name.trim() || plan.name,
        tagline: draft.tagline.trim(),
        price: toInt(draft.price, plan.price),
        listings: toInt(draft.listings, plan.listings),
        durationDays: toInt(draft.durationDays, plan.durationDays),
        vipCount: toInt(draft.vipCount, plan.vipCount),
        topCount: toInt(draft.topCount, plan.topCount),
        placementDays: toInt(draft.placementDays, plan.placementDays),
        priority: Boolean(draft.priority),
        sortOrder: toInt(draft.sortOrder, plan.sortOrder),
        features: toLines(draft.features),
        isPopular: Boolean(draft.isPopular),
        active: Boolean(draft.active),
      }
      // The panel's own endpoint, not the generic collection write: it
      // normalises the numbers the same way the invoice does and leaves a line
      // in the journal («Змінено тарифний пакет»), which is what makes the audit
      // screen trustworthy.
      const saved = await adminUpdatePlan(plan.id, payload)
      const row = saved?.plan && typeof saved.plan === 'object' ? saved.plan : { ...plan, ...payload }

      // Only one package may be recommended: the moment one is stamped, the
      // others lose the stamp — the page must never lift two cards.
      const rivals = payload.isPopular ? plans.filter((p) => p.id !== plan.id && p.isPopular) : []
      if (rivals.length) {
        await Promise.all(rivals.map((rival) => adminUpdatePlan(rival.id, { isPopular: false })))
      }

      setPlans((prev) =>
        tariffPlansOf(
          prev.map((item) => {
            if (item.id === plan.id) return { ...item, ...row }
            if (payload.isPopular && item.isPopular) return { ...item, isPopular: false }
            return item
          }),
          { includeInactive: true },
        ),
      )
      setOpenPlan('')
      broadcastTariffChange()
      setNotice({ tone: 'ok', text: `Пакет «${payload.name}» збережено — сторінка тарифів уже показує нові умови.` })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося зберегти пакет' })
    } finally {
      setBusy('')
    }
  }

  async function saveService(service, draft) {
    setBusy(`service:${service.id}`)
    setNotice(null)
    try {
      const payload = {
        name: draft.name.trim() || service.name,
        description: draft.description.trim(),
        placement: draft.placement,
        durationDays: toInt(draft.durationDays, service.durationDays),
        price: toInt(draft.price, service.price),
        sortOrder: toInt(draft.sortOrder, service.sortOrder),
        active: Boolean(draft.active),
        updatedAt: new Date().toISOString(),
      }
      const saved = await patch('promotionServices', service.id, payload)
      const row = saved && typeof saved === 'object' ? saved : { ...service, ...payload }
      setServices((prev) =>
        prev.map((item) => (item.id === service.id ? normalizePromotionService({ ...item, ...row }) : item)),
      )
      setOpenService('')
      setNotice({ tone: 'ok', text: `Послугу «${payload.name}» збережено.` })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося зберегти послугу' })
    } finally {
      setBusy('')
    }
  }

  /** The «на продажу» switch — one press, saved immediately. */
  async function togglePlanActive(plan) {
    setBusy(`plan:${plan.id}`)
    setNotice(null)
    try {
      const saved = await adminUpdatePlan(plan.id, { active: !plan.active })
      const row = saved?.plan && typeof saved.plan === 'object' ? saved.plan : null
      setPlans((prev) =>
        prev.map((item) =>
          item.id === plan.id
            ? normalizeTariffPlan({ ...item, ...(row || { active: !plan.active }) })
            : item,
        ),
      )
      broadcastTariffChange()
      setNotice({
        tone: 'ok',
        text: !plan.active
          ? `Пакет «${plan.name}» знову продається.`
          : `Пакет «${plan.name}» знято з продажу — на сторінці його більше немає.`,
      })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося змінити пакет' })
    } finally {
      setBusy('')
    }
  }

  /** The gold stamp — exclusive, so the page always lifts exactly one card. */
  async function togglePlanPopular(plan) {
    setBusy(`plan:${plan.id}`)
    setNotice(null)
    const next = !plan.isPopular
    try {
      const saved = await adminUpdatePlan(plan.id, { isPopular: next })
      const row = saved?.plan && typeof saved.plan === 'object' ? saved.plan : null
      if (next) {
        await Promise.all(
          plans
            .filter((item) => item.id !== plan.id && item.isPopular)
            .map((item) => adminUpdatePlan(item.id, { isPopular: false })),
        )
      }
      setPlans((prev) =>
        prev.map((item) => {
          if (item.id === plan.id) {
            return normalizeTariffPlan({ ...item, ...(row || { isPopular: next }) })
          }
          return next && item.isPopular ? { ...item, isPopular: false } : item
        }),
      )
      setNotice({
        tone: 'ok',
        text: next
          ? `Пакет «${plan.name}» тепер рекомендований — він піднятий на сторінці тарифів.`
          : `Пакет «${plan.name}» більше не рекомендований.`,
      })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося змінити рекомендацію' })
    } finally {
      setBusy('')
    }
  }

  /**
   * Move a package one step up or down the price list.
   *
   * The order on /tariffs is `sortOrder`, so moving a card is a write to that
   * number — not a drag that only lives in this browser. Both neighbours are
   * renumbered through the engine's own endpoint (`adminUpdatePlan`), which
   * normalises them and leaves a line in the journal, so the page a seller opens
   * a second later shows the new order.
   */
  async function movePlan(plan, delta) {
    const ordered = [...plans].sort((a, b) => Number(a.sortOrder) - Number(b.sortOrder))
    const index = ordered.findIndex((item) => item.id === plan.id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= ordered.length) return

    const swapped = [...ordered]
    ;[swapped[index], swapped[target]] = [swapped[target], swapped[index]]
    const renumbered = swapped.map((item, position) => ({ ...item, sortOrder: position + 1 }))
    // Only the rows whose NUMBER actually changed are written — each one is
    // compared with its own previous value, not with whoever stood in that spot.
    const before = new Map(ordered.map((item) => [String(item.id), Number(item.sortOrder)]))
    const changed = renumbered.filter((item) => before.get(String(item.id)) !== item.sortOrder)

    setBusy(`order:${plan.id}`)
    setNotice(null)
    try {
      // Both rows change value, so they are written together: a half-applied
      // swap would put two packages on the same step.
      await Promise.all(changed.map((item) => adminUpdatePlan(item.id, { sortOrder: item.sortOrder })))
      setPlans(renumbered)
      const position = renumbered.findIndex((item) => item.id === plan.id) + 1
      setNotice({
        tone: 'ok',
        text: `Пакет «${plan.name}» тепер ${position}-й на сторінці тарифів.`,
      })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося змінити порядок пакетів' })
      // The list on screen may now disagree with the database — re-read it
      // instead of leaving the owner with numbers that were never saved.
      await load({ silent: true })
    } finally {
      setBusy('')
    }
  }

  async function toggleServiceActive(service) {
    setBusy(`service:${service.id}`)
    setNotice(null)
    try {
      const saved = await patch('promotionServices', service.id, {
        active: !service.active,
        updatedAt: new Date().toISOString(),
      })
      setServices((prev) =>
        prev.map((item) =>
          item.id === service.id
            ? normalizePromotionService({
                ...item,
                ...(saved && typeof saved === 'object' ? saved : { active: !service.active }),
              })
            : item,
        ),
      )
      setNotice({
        tone: 'ok',
        text: !service.active
          ? `Послуга «${service.name}» знову продається.`
          : `Послугу «${service.name}» знято з продажу — купити її більше не можна.`,
      })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося змінити послугу' })
    } finally {
      setBusy('')
    }
  }

  /** A brand-new package: created through the engine's own door, journalled. */
  async function createPlan(_draft, draft) {
    const name = String(draft.name || '').trim()
    if (name.length < 2) {
      setNotice({ tone: 'err', text: 'Вкажіть назву пакета — її побачить продавець на сторінці тарифів' })
      return
    }
    setBusy('create')
    setNotice(null)
    try {
      const payload = {
        name,
        tagline: draft.tagline.trim(),
        price: toInt(draft.price, 0),
        listings: toInt(draft.listings, 0),
        durationDays: toInt(draft.durationDays, 0),
        vipCount: toInt(draft.vipCount, 0),
        topCount: toInt(draft.topCount, 0),
        placementDays: toInt(draft.placementDays, 0),
        priority: Boolean(draft.priority),
        sortOrder: toInt(draft.sortOrder, plans.length + 1),
        features: toLines(draft.features),
        isPopular: Boolean(draft.isPopular),
        active: Boolean(draft.active),
      }
      const saved = await adminCreatePlan(payload)
      const row = saved?.plan && typeof saved.plan === 'object' ? saved.plan : null
      if (row) {
        // Only one package may carry the gold «Найпопулярніший» stamp.
        if (payload.isPopular) {
          await Promise.all(
            plans.filter((item) => item.isPopular).map((item) => adminUpdatePlan(item.id, { isPopular: false })),
          )
        }
        setPlans((prev) =>
          tariffPlansOf(
            [...prev.map((item) => (payload.isPopular && item.isPopular ? { ...item, isPopular: false } : item)), row],
            { includeInactive: true },
          ),
        )
      } else {
        await load({ silent: true })
      }
      setCreating(false)
      broadcastTariffChange()
      setNotice({ tone: 'ok', text: `Пакет «${name}» створено — він уже на сторінці тарифів.` })
    } catch (err) {
      setNotice({ tone: 'err', text: err.message || 'Не вдалося створити пакет' })
    } finally {
      setBusy('')
    }
  }

  const livePlans = plans.filter((plan) => plan.active).length
  const liveServices = services.filter((service) => service.active).length

  return (
    <div className="space-y-3">
      {/* Header — what this screen is, in one sentence. */}
      <section className="ledger-panel p-3.5 sm:p-4">
        <PageHead
          kicker="Продажі сайту"
          title="Тарифи та просування"
          lead="Ціни пакетів публікацій і платних послуг — те, що продавець бачить на сторінці «Тарифи та просування». Змініть ціну або ліміт і натисніть «Зберегти»: сторінка оновиться одразу."
          aside={
            <>
              <Chip label={`${livePlans} ${plural(livePlans, 'пакет', 'пакети', 'пакетів')}`} tone="done" />
              <Chip label={`${liveServices} ${plural(liveServices, 'послуга', 'послуги', 'послуг')}`} tone="progress" />
              <button
                type="button"
                onClick={() => load()}
                disabled={loading}
                aria-label="Оновити список"
                title="Оновити список"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Оновити</span>
              </button>
              <Link
                to="/admin/tariffs/orders"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon name="receipt" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Оплати та квитанції</span>
              </Link>
              <Link
                to="/tariffs"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110"
              >
                <span className="hidden sm:inline">Сторінка на сайті</span>
                <span className="sm:hidden">Сайт</span>
                <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
              </Link>
            </>
          }
        />
      </section>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{error}</div>
      )}

      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[12.5px] ${
            notice.tone === 'err'
              ? 'border-danger/30 bg-danger/10 text-danger'
              : 'border-buy/25 bg-buy/10 text-buy'
          }`}
        >
          <AdminIcon
            paths={notice.tone === 'err' ? ['M12 9v4', 'M12 17h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'] : ['M20 6 9 17l-5-5']}
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Закрити повідомлення"
            className="shrink-0 rounded px-1 opacity-70 transition-opacity hover:opacity-100"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <div className="h-[108px] animate-pulse rounded-xl border border-line bg-surface" />
          <div className="h-[190px] animate-pulse rounded-xl border border-line bg-surface" />
        </div>
      ) : (
        <>
          <TariffsOverview plans={plans} services={services} purchases={purchases} />

          {/* ── The packages ───────────────────────────────────────────────
              A dense price sheet rather than a stack of cards: one line per
              package (name, price, what it hands over) with its switches on the
              same line, and the editor opening underneath the line it belongs
              to. A desktop row is ~40px tall, so all four packages and their
              prices are read without scrolling. */}
          <section className="ledger-panel p-3.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-serif text-base font-extrabold tracking-tight text-text">Пакети публікацій</h2>
                <p className="mt-0.5 max-w-2xl text-[11px] leading-snug text-text-muted">
                  Скільки об’явлень входить у пакет, скільки VIP і ТОП він включає та скільки коштує. Уже оплачені
                  замовлення зберігають умови на момент покупки — нова ціна діє лише для нових.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  to="/admin/tariffPlans"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                >
                  Усі пакети
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setCreating((prev) => !prev)
                    setOpenPlan('')
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110"
                >
                  <AdminIcon paths={['M12 5v14', 'M5 12h14']} className="h-3.5 w-3.5" />
                  {creating ? 'Закрити форму' : 'Створити пакет'}
                </button>
              </div>
            </div>

            {creating && (
              <div className="mt-2">
                <p className="text-[10px] leading-snug text-text-muted">
                  Ті самі поля, що й у діючого пакета: назва, ціна, кількість публікацій, строк дії та вкладені
                  VIP і ТОП. Після створення пакет одразу з’явиться на сторінці тарифів.
                </p>
                <PlanEditor
                  plan={NEW_PLAN}
                  busy={busy === 'create'}
                  onSave={createPlan}
                  onCancel={() => setCreating(false)}
                  saveLabel="Створити пакет"
                />
              </div>
            )}

            {plans.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-line bg-bg/60 px-3 py-5 text-center text-[12.5px] text-text-muted">
                Пакетів немає. Додайте перший — сторінка тарифів не може бути порожньою.
              </p>
            ) : (
              <>
                <div className="mt-3 hidden border-b border-line px-1 pb-1 text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted md:grid md:grid-cols-[minmax(0,1fr)_76px_270px] md:gap-x-2 lg:grid-cols-[minmax(0,1fr)_76px_140px_270px]">
                  <span>Пакет</span>
                  <span className="text-right">Ціна</span>
                  <span className="hidden lg:block">Що входить</span>
                  <span className="text-right">Порядок і дії</span>
                </div>

                <ul className="divide-y divide-line">
                  {plans.map((plan, planIndex) => (
                    <li key={plan.id} className="py-1.5">
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 md:grid-cols-[minmax(0,1fr)_76px_270px] lg:grid-cols-[minmax(0,1fr)_76px_140px_270px]">
                        {/* Name — and, on a phone, the price beside it. */}
                        <div className="col-span-2 flex min-w-0 items-center justify-between gap-2 md:col-span-1 md:block">
                          <div className="min-w-0">
                            <p className="flex flex-wrap items-center gap-1.5">
                              <span className="font-serif text-[13.5px] font-extrabold tracking-tight text-text">
                                {plan.name}
                              </span>
                              {plan.isPopular && (
                                <span className="rounded bg-brass-light px-1 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.1em] text-dark">
                                  Хіт
                                </span>
                              )}
                              {!plan.active && <Chip label="Знято" tone="muted" />}
                            </p>
                            <p className="truncate text-[10.5px] text-text-muted">
                              {plan.tagline || 'Без підпису'}
                              {/* Below the wide column the numbers travel with the
                                  tagline, so nothing is dropped for the sake of a
                                  narrow screen. */}
                              <span className="lg:hidden">
                                {' · '}
                                {listingsLabel(plan.listings)}
                                {bundledSlotsLabel(plan) ? ` · ${bundledSlotsLabel(plan)}` : ''}
                              </span>
                            </p>
                          </div>
                          <span className="shrink-0 text-[13px] font-bold tabular-nums text-price md:hidden">
                            {planPriceLabel(plan)}
                          </span>
                        </div>

                        <span className="hidden text-right text-[13px] font-bold tabular-nums text-price md:block">
                          {planPriceLabel(plan)}
                        </span>

                        <span className="col-span-1 hidden text-[10.5px] leading-snug text-text-muted lg:block">
                          {listingsLabel(plan.listings)}
                          {bundledSlotsLabel(plan) ? ` · ${bundledSlotsLabel(plan)}` : ' · без просування'}
                        </span>

                        <div className="col-span-2 flex flex-wrap items-center justify-end gap-1 md:col-span-1 md:flex-nowrap">
                          {/* The order of the cards on /tariffs — one press per
                              step, written to the database, not just re-drawn
                              here. The ends of the list are disabled, so a
                              package can never be moved off the page. */}
                          <span className="inline-flex items-center overflow-hidden rounded-lg border border-line bg-surface">
                            <button
                              type="button"
                              onClick={() => movePlan(plan, -1)}
                              disabled={planIndex === 0 || busy === `order:${plan.id}`}
                              aria-label={`Підняти пакет «${plan.name}» вище`}
                              title="Вище на сторінці тарифів"
                              className="grid h-6 w-6 place-items-center text-text-muted transition-colors hover:bg-bg hover:text-primary disabled:opacity-30 disabled:hover:bg-surface disabled:hover:text-text-muted"
                            >
                              <AdminIcon paths={['M18 15l-6-6-6 6']} className="h-3 w-3" />
                            </button>
                            <span className="h-6 w-px bg-line" aria-hidden="true" />
                            <button
                              type="button"
                              onClick={() => movePlan(plan, 1)}
                              disabled={planIndex === plans.length - 1 || busy === `order:${plan.id}`}
                              aria-label={`Опустити пакет «${plan.name}» нижче`}
                              title="Нижче на сторінці тарифів"
                              className="grid h-6 w-6 place-items-center text-text-muted transition-colors hover:bg-bg hover:text-primary disabled:opacity-30 disabled:hover:bg-surface disabled:hover:text-text-muted"
                            >
                              <AdminIcon paths={['M6 9l6 6 6-6']} className="h-3 w-3" />
                            </button>
                          </span>
                          <Toggle
                            on={plan.active}
                            label={plan.active ? 'На продажу' : 'Знято'}
                            onClick={() => togglePlanActive(plan)}
                            disabled={busy === `plan:${plan.id}`}
                          />
                          {/* The gold stamp — one press, and the previous one is
                              removed on the server in the same move. */}
                          <button
                            type="button"
                            onClick={() => togglePlanPopular(plan)}
                            disabled={busy === `plan:${plan.id}`}
                            aria-pressed={plan.isPopular}
                            aria-label={
                              plan.isPopular
                                ? `Зняти позначку «рекомендований» з пакета «${plan.name}»`
                                : `Зробити пакет «${plan.name}» рекомендованим`
                            }
                            title={plan.isPopular ? 'Рекомендований — натисніть, щоб зняти' : 'Зробити рекомендованим'}
                            className={`grid h-6 w-6 place-items-center rounded-lg border transition-colors disabled:opacity-50 ${
                              plan.isPopular
                                ? 'border-primary/40 bg-primary/15 text-primary'
                                : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
                            }`}
                          >
                            <AdminIcon name="star" className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenPlan((prev) => (prev === plan.id ? '' : plan.id))}
                            aria-expanded={openPlan === plan.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
                          >
                            <AdminIcon
                              paths={
                                openPlan === plan.id
                                  ? ['M18 15l-6-6-6 6']
                                  : ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z']
                              }
                              className="h-3 w-3"
                            />
                            {openPlan === plan.id ? 'Закрити' : 'Змінити'}
                          </button>
                        </div>
                      </div>

                      {openPlan === plan.id && (
                        <PlanEditor
                          key={plan.id}
                          plan={plan}
                          busy={busy === `plan:${plan.id}`}
                          onSave={savePlan}
                          onCancel={() => setOpenPlan('')}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* ── The paid services ────────────────────────────────────────── */}
          <section className="ledger-panel p-3.5 sm:p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-serif text-base font-extrabold tracking-tight text-text">Послуги просування</h2>
                <p className="mt-0.5 max-w-2xl text-[11px] leading-snug text-text-muted">
                  Що продавець може купити окремо від пакета: VIP, ТОП, виділення в розділі та разова публікація.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  to="/admin/promotionServices"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                >
                  Усі послуги
                </Link>
                <Link
                  to="/admin/promotionServices/new"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110"
                >
                  <AdminIcon paths={['M12 5v14', 'M5 12h14']} className="h-3.5 w-3.5" />
                  Додати послугу
                </Link>
              </div>
            </div>

            {services.length === 0 ? (
              <p className="mt-3 rounded-lg border border-dashed border-line bg-bg/60 px-3 py-5 text-center text-[12.5px] text-text-muted">
                Послуг немає — продавець може купити лише пакети. Додайте VIP або ТОП, щоб продавати просування окремо.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {services.map((service) => (
                  <li key={service.id} className="py-2">
                    <div className="flex flex-wrap items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-[12.5px] font-bold text-text">{service.name}</p>
                          <Chip label={placementLabel(service.placement)} tone="progress" />
                          {!service.active && <Chip label="Знято з продажу" tone="muted" />}
                        </div>
                        <p className="line-clamp-2 text-[10.5px] leading-snug text-text-muted">
                          {service.description || 'Без опису'}
                        </p>
                        <p className="text-[10.5px] font-semibold tabular-nums text-text">
                          {money(service.price)} · {serviceDaysLabel(service)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        <Toggle
                          on={service.active}
                          label={service.active ? 'На продажу' : 'Знято'}
                          onClick={() => toggleServiceActive(service)}
                          disabled={busy === `service:${service.id}`}
                        />
                        <button
                          type="button"
                          onClick={() => setOpenService((prev) => (prev === service.id ? '' : service.id))}
                          aria-expanded={openService === service.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
                        >
                          <AdminIcon
                            paths={
                              openService === service.id
                                ? ['M18 15l-6-6-6 6']
                                : ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z']
                            }
                            className="h-3 w-3"
                          />
                          {openService === service.id ? 'Закрити' : 'Змінити'}
                        </button>
                      </div>
                    </div>

                    {openService === service.id && (
                      <ServiceEditor
                        key={service.id}
                        service={service}
                        busy={busy === `service:${service.id}`}
                        onSave={saveService}
                        onCancel={() => setOpenService('')}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <PurchaseLog purchases={purchases} />
        </>
      )}
    </div>
  )
}
