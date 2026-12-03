import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, ICONS, dateTime, money, plural } from './adminNav.js'
import { bannerAdsPath } from './bannerAdsNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import AdPromotionDialog from './AdPromotionDialog.jsx'
import {
  campaignError,
  draftFromPromotion,
  eventsForService,
  newDraft,
  promotionTerms,
  promotionsOf,
  scopeLabel,
  serviceCounts,
  termsOf,
  toPayload,
} from './adPromotionDraft.js'
import { PRICING_SERVICES, dayLabel, pricingServiceDef } from '../../lib/promotionPricing.js'
import {
  AD_PROMOTION_EVENT_LABELS,
  formatKyivStamp,
  snapshotLine,
} from '../../lib/adPromotions.js'
import {
  createAdPromotion,
  deleteAdPromotion,
  endAdPromotion,
  extendAdPromotion,
  getAdminAdPromotions,
  pauseAdPromotion,
  readAdminPayload,
  resumeAdPromotion,
  updateAdPromotion,
} from '../../services/adPromotionsApi.js'

// РЕКЛАМА › АКЦІЇ ТА ЗНИЖКИ — the campaigns themselves.
//
// SIX SERVICES, SIX INDEPENDENT SETS OF CAMPAIGNS. The screen is one tab per
// service, and everything below the tabs belongs to the open one: a discount on
// VIP is written, listed, paused and ended without ever touching ТОП, підняття,
// виділення, the site banners or the «тов-баннер».
//
// WHAT THE OWNER CAN DO WITH A CAMPAIGN: create it, edit it, switch it off and
// back on, end it early, extend it, and delete it while nobody has paid under it.
// The price list itself is NOT touched — a campaign is a layer over the prices of
// «Ціни та тарифи», so the moment it ends the usual price is simply what is
// there, with no rollback anywhere.
//
// TIME IS KYIV TIME. Both moments of a campaign are typed and printed in
// Europe/Kyiv, and the state («діє», «запланована», «завершена») is computed from
// the clock, never read from a flag — a campaign whose end has passed stops
// discounting by itself.
//
// ONE DISCOUNT PER PURCHASE, NEVER TWO. That rule is not enforced here: it is
// enforced by `resolveAdPrice()` on the server, which the dialog's preview calls
// too. The panel therefore shows what a term really costs, and warns when another
// running campaign would actually give the buyer more.
//
// The screen reads and writes three collections only — adPromotions, its journal
// and the price snapshots of past orders — through server-ad-promotions.js.
// Orders, payments, receipts, the listing form and the VIP/ТОП display rules are
// not touched.

const CARD = 'rounded-2xl border border-line bg-surface'

const ICON_BY_SERVICE = {
  vip: ICONS.star,
  top: ICONS.promote,
  bump: ICONS.bump,
  highlight: ICONS.sparkle,
  site_banner: ICONS.banners,
  tv_banner: ICONS.topBanner,
}

const iconOf = (code) => ICON_BY_SERVICE[code] || ICONS.tariff

// The state of a campaign is a StatusChip like every other state of the panel,
// so this map holds TONES of that one pill instead of a second set of colours.
// `active` means money is flowing → buy; `scheduled` waits for its window → gold;
// `paused` and `ended` ask nothing of the owner → neutral.
const PROMOTION_TONE = {
  active: 'buy',
  scheduled: 'gold',
  paused: 'neutral',
  ended: 'neutral',
}

const EXTEND_DAYS = [3, 7, 14, 30]

/** «−20 %» / «−50 ₴» — the campaign as a badge. */
function discountLabel(promotion) {
  return promotion.discountType === 'fixed'
    ? `−${money(promotion.discountValue)}`
    : `−${Math.round(Number(promotion.discountValue) || 0)} %`
}

function Chip({ children, tone = 'neutral' }) {
  // The panel's one pill (src/components/ui/StatusChip.jsx). `resolveTone` there
  // already accepts the old names this screen used (muted / gold / green), so a
  // campaign's state wears exactly the same chip as a payment request.
  return (
    <StatusChip tone={tone} size="xs">
      {children}
    </StatusChip>
  )
}

/** A small action of one row: icon + label, and a busy state of its own. */
function RowAction({ icon, label, onClick, disabled = false, tone = 'default', busy = false }) {
  const tones = {
    default: 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary',
    danger: 'border-line bg-surface text-text-muted hover:border-danger/30 hover:bg-danger/10 hover:text-danger',
    primary: 'border-primary/35 bg-primary/5 text-primary hover:bg-primary/10',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || busy}
      title={label}
      aria-label={label}
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${tones[tone]}`}
    >
      {busy ? (
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent opacity-70" />
      ) : (
        <AdminIcon paths={icon} className="h-3 w-3" />
      )}
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

/**
 * ONE CAMPAIGN — its name, its state, the discount it gives on each chosen term,
 * its window in Kyiv time, and the five things that can be done with it.
 *
 * The row owns the two decisions that need a second press (extend and the two
 * confirmations) and nothing else: every write is reported to the panel, which
 * re-reads the answer of the server.
 */
function PromotionRow({ promotion, services, busy, error, actions }) {
  const [inline, setInline] = useState('')
  const [days, setDays] = useState('7')

  const prices = promotionTerms(promotion, services)
  const shown = prices.slice(0, 3)
  const rest = prices.length - shown.length
  const ended = promotion.status === 'ended'

  return (
    <li className="px-4 py-3 sm:px-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="text-sm font-bold leading-tight text-text">{promotion.title}</h3>
            <Chip tone={PROMOTION_TONE[promotion.status] || 'neutral'}>{promotion.label}</Chip>
            {promotion.endedEarly ? <Chip>достроково</Chip> : null}
            <Chip tone="gold">{discountLabel(promotion)}</Chip>
          </div>

          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-relaxed text-text-muted">
            <span className="font-semibold text-text">{scopeLabel(promotion)}</span>
            <span aria-hidden="true" className="text-text-muted/40">·</span>
            <span className="tabular-nums">
              {formatKyivStamp(promotion.startsAt)} – {formatKyivStamp(promotion.endsAt)}
            </span>
            <span className="font-semibold text-text-muted/80" title="Час Europe/Kyiv">
              Київ
            </span>
            {promotion.note ? (
              <>
                <span aria-hidden="true" className="text-text-muted/40">·</span>
                <span className="truncate italic">{promotion.note}</span>
              </>
            ) : null}
          </p>

          {/* What one term really costs under this campaign. */}
          {shown.length ? (
            <ul className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {shown.map((term) => (
                <li
                  key={term.planId}
                  className="flex items-center gap-1.5 rounded-lg border border-line bg-bg/60 px-2 py-1 text-[11px] tabular-nums"
                >
                  <span className="font-semibold text-text-muted">{term.daysLabel}</span>
                  {term.savings > 0 ? (
                    <>
                      <span className="text-text-muted line-through">{money(term.basePrice)}</span>
                      <span className="font-bold text-price">{money(term.finalPrice)}</span>
                      <span className="text-[10px] font-bold text-buy">−{money(term.savings)}</span>
                    </>
                  ) : (
                    <span className="text-text-muted">{money(term.basePrice)}</span>
                  )}
                </li>
              ))}
              {rest > 0 ? (
                <li className="text-[11px] text-text-muted">
                  та ще {rest} {plural(rest, 'строк', 'строки', 'строків')}
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="mt-1.5 text-[11px] text-warn">
              У прайсі цієї послуги немає строків — акція не діє ні на що.
            </p>
          )}

          {ended ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">
              {promotion.endedEarly
                ? 'Завершена достроково'
                : 'Строк минув'}{' '}
              {promotion.endedAt ? dateTime(promotion.endedAt) : ''} — покупці платять звичайну ціну.
              Продовжіть акцію, щоб вона знову діяла.
            </p>
          ) : null}
        </div>

        {/* ── The actions ─────────────────────────────────────────────────── */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <RowAction
            icon={['M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7', 'M18.5 2.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z']}
            label="Змінити"
            onClick={() => actions.onEdit(promotion)}
            disabled={busy}
          />
          {promotion.status === 'paused' ? (
            <RowAction
              icon={['M5 3l14 9-14 9V3z']}
              label="Увімкнути"
              busy={busy}
              onClick={() => actions.onResume(promotion)}
            />
          ) : (
            <RowAction
              icon={['M10 4v16', 'M14 4v16']}
              label="Вимкнути"
              onClick={() => actions.onPause(promotion)}
              disabled={busy || promotion.status === 'ended'}
            />
          )}
          <RowAction
            icon={['M12 5v14', 'M5 12h14']}
            label="Продовжити"
            onClick={() => setInline(inline === 'extend' ? '' : 'extend')}
            disabled={busy}
          />
          {promotion.status !== 'ended' ? (
            <RowAction
              icon={['M18 6 6 18', 'M6 6l12 12']}
              label="Завершити"
              onClick={() => setInline(inline === 'end' ? '' : 'end')}
              disabled={busy}
            />
          ) : null}
          {promotion.status !== 'active' ? (
            <RowAction
              icon={['M3 6h18', 'M8 6V4h8v2', 'M6 6l1 14h10l1-14', 'M10 10v7', 'M14 10v7']}
              label="Видалити"
              tone="danger"
              onClick={() => setInline(inline === 'delete' ? '' : 'delete')}
              disabled={busy}
            />
          ) : null}
        </div>
      </div>

      {/* ── The second press ──────────────────────────────────────────────── */}
      {inline === 'extend' ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-primary/25 bg-primary/[0.04] px-3 py-2">
          <span className="text-[11px] font-bold text-primary">Продовжити на:</span>
          {EXTEND_DAYS.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={Number(days) === value}
              onClick={() => setDays(String(value))}
              className={`rounded-lg border px-2 py-1 text-[11px] font-bold tabular-nums transition-colors ${
                Number(days) === value
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
              }`}
            >
              {dayLabel(value)}
            </button>
          ))}
          <label className="flex items-center gap-1">
            <span className="sr-only">Скільки днів додати</span>
            <input
              type="number"
              min={1}
              max={365}
              step={1}
              value={days}
              onChange={(event) => setDays(event.target.value)}
              className="w-16 rounded-lg border border-line bg-surface px-2 py-1 text-right text-[11px] font-bold tabular-nums text-text outline-none focus:border-primary"
            />
            <span className="text-[11px] text-text-muted">днів</span>
          </label>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              const value = Math.round(Number(days) || 0)
              if (value <= 0) return
              actions.onExtend(promotion, value)
              setInline('')
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-2.5 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110 disabled:opacity-50"
          >
            Продовжити
          </button>
          <button
            type="button"
            onClick={() => setInline('')}
            className="text-[11px] font-semibold text-text-muted transition-colors hover:text-text"
          >
            Скасувати
          </button>
          <p className="w-full text-[10px] leading-relaxed text-text-muted">
            Дні додаються до поточного завершення ({formatKyivStamp(promotion.endsAt)}). Завершена
            акція від цього знову стає чинною.
          </p>
        </div>
      ) : null}

      {inline === 'end' ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2">
          <span className="text-[11px] font-bold text-danger">
            Завершити зараз? Знижка перестане діяти негайно.
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              actions.onEnd(promotion)
              setInline('')
            }}
            className="rounded-lg bg-danger px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-danger disabled:opacity-50"
          >
            Завершити
          </button>
          <button
            type="button"
            onClick={() => setInline('')}
            className="text-[11px] font-semibold text-danger transition-colors hover:text-danger"
          >
            Ні
          </button>
        </div>
      ) : null}

      {inline === 'delete' ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2">
          <span className="text-[11px] font-bold text-text">
            Видалити акцію зовсім? Це незворотно.
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              actions.onDelete(promotion)
              setInline('')
            }}
            className="rounded-lg border border-danger/30 bg-white px-2.5 py-1 text-[11px] font-bold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
          >
            Так, видалити
          </button>
          <button
            type="button"
            onClick={() => setInline('')}
            className="text-[11px] font-semibold text-text-muted transition-colors hover:text-text"
          >
            Ні
          </button>
        </div>
      ) : null}

      {error ? (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[11px] font-semibold leading-relaxed text-danger">
          <AdminIcon paths={['M12 9v4', 'M12 17h.01']} className="mt-0.5 h-3 w-3 shrink-0" />
          {error}
        </p>
      ) : null}
    </li>
  )
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

export default function AdsPromotionsPanel({ initialState = null }) {
  const [data, setData] = useState(initialState)
  const [activeCode, setActiveCode] = useState(PRICING_SERVICES[0].code)
  const [loading, setLoading] = useState(!initialState)
  const [loadError, setLoadError] = useState('')
  const [busyId, setBusyId] = useState('')
  const [rowError, setRowError] = useState({ id: '', message: '' })
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState({ open: false, mode: 'create', draft: null })

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setData(await getAdminAdPromotions())
      setRowError({ id: '', message: '' })
    } catch (err) {
      setLoadError(campaignError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (initialState) return
    load()
  }, [load, initialState])

  // A failure or a «saved» line belongs to the tab it happened on.
  useEffect(() => {
    setRowError({ id: '', message: '' })
    setNotice('')
  }, [activeCode])

  const nowMs = useMemo(() => Date.parse(data?.now || '') || Date.now(), [data])
  const services = useMemo(() => data?.services || [], [data])
  const promotions = useMemo(() => data?.promotions || [], [data])
  const def = pricingServiceDef(activeCode)
  const terms = useMemo(() => termsOf(services, activeCode), [services, activeCode])
  const rows = useMemo(() => promotionsOf(promotions, activeCode, nowMs), [promotions, activeCode, nowMs])
  const counts = useMemo(() => serviceCounts(promotions, activeCode, nowMs), [promotions, activeCode, nowMs])
  const journal = useMemo(
    () => eventsForService(data?.events, promotions, activeCode).slice(0, 8),
    [data, promotions, activeCode],
  )
  const snapshots = useMemo(() => (data?.snapshots || []).slice(0, 6), [data])

  /** One write, one re-read: the screen always shows what the server stored. */
  async function run(id, request, doneMessage) {
    if (busyId) return
    setBusyId(id)
    setRowError({ id: '', message: '' })
    setNotice('')
    try {
      const answer = await request()
      setData(readAdminPayload(answer))
      setNotice(doneMessage)
    } catch (err) {
      setRowError({ id, message: campaignError(err) })
    } finally {
      setBusyId('')
    }
  }

  const actions = {
    onEdit: (promotion) =>
      setDialog({ open: true, mode: 'edit', draft: draftFromPromotion(promotion) }),
    onPause: (promotion) =>
      run(promotion.id, () => pauseAdPromotion(promotion.id), 'Акцію вимкнено — знижка більше не діє.'),
    onResume: (promotion) =>
      run(promotion.id, () => resumeAdPromotion(promotion.id), 'Акцію знову увімкнено.'),
    onEnd: (promotion) =>
      run(promotion.id, () => endAdPromotion(promotion.id), 'Акцію завершено достроково — діє звичайна ціна.'),
    onExtend: (promotion, days) =>
      run(
        promotion.id,
        () => extendAdPromotion(promotion.id, { days }),
        `Акцію продовжено на ${dayLabel(days)}.`,
      ),
    onDelete: (promotion) =>
      run(promotion.id, () => deleteAdPromotion(promotion.id), 'Акцію видалено.'),
  }

  /** The dialog's save. Errors are thrown back to it, so it prints the sentence. */
  async function submitDialog(draft) {
    const payload = toPayload(draft)
    const editing = Boolean(draft.id)
    const answer = editing
      ? await updateAdPromotion(draft.id, payload)
      : await createAdPromotion(payload)
    setData(readAdminPayload(answer))
    setNotice(
      editing
        ? 'Акцію збережено — покупці бачать нові ціни одразу.'
        : 'Акцію створено. Вона діє лише у вказаному вікні й лише для цієї послуги.',
    )
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-56 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    )
  }

  if (loadError) {
    return (
      <section className={`${CARD} px-5 py-6`}>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger">
            <AdminIcon
              paths={['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z']}
              className="h-5 w-5"
            />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-bold text-text">Акції не завантажилися</h2>
            <p className="mt-1 text-sm leading-relaxed text-text-muted">{loadError}</p>
            <button
              type="button"
              onClick={load}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99]"
            >
              <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-4 w-4" />
              Спробувати ще раз
            </button>
          </div>
        </div>
      </section>
    )
  }

  return (
    <div className="space-y-4">
      {/* ── What this screen is ─────────────────────────────────────────────── */}
      <section className={`${CARD} px-4 py-3.5 sm:px-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold text-text">Як діють знижки</h2>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted">
              Шість послуг — шість незалежних наборів акцій. Знижка діє лише в указаному вікні й лише
              на обрані строки своєї послуги; на одну покупку завжди діє одна знижка — більша.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] leading-tight text-text-muted">
              {data?.updatedAt ? `оновлено ${dateTime(data.updatedAt)}` : 'акцій ще не створювали'}
              <br />
              <span className="text-text-muted/80">час — Київ (Europe/Kyiv)</span>
            </span>
            <button
              type="button"
              onClick={load}
              disabled={Boolean(busyId)}
              title="Прочитати акції з сервера ще раз"
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
            >
              <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
              Оновити
            </button>
            <button
              type="button"
              disabled={!terms.length}
              title={terms.length ? 'Створити акцію для цієї послуги' : 'Спершу додайте тарифи в «Цінах і тарифах»'}
              onClick={() => setDialog({ open: true, mode: 'create', draft: newDraft(activeCode, nowMs) })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AdminIcon paths={['M12 5v14', 'M5 12h14']} className="h-3.5 w-3.5" />
              Створити акцію
            </button>
          </div>
        </div>
      </section>

      {/* ── The six services ────────────────────────────────────────────────── */}
      <section className={CARD}>
        <div className="-mx-1 px-1 table-scroll sm:mx-0 sm:px-0">
          <div
            role="group"
            aria-label="Рекламні послуги"
            className="flex w-max gap-2 p-2.5 sm:w-auto sm:flex-wrap"
          >
            {PRICING_SERVICES.map((serviceDef) => {
              const own = serviceCounts(promotions, serviceDef.code, nowMs)
              const isActive = serviceDef.code === activeCode
              const total = own.active + own.scheduled + own.paused + own.ended
              return (
                <button
                  key={serviceDef.code}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveCode(serviceDef.code)}
                  className={`flex min-w-[10.5rem] shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-all ${
                    isActive
                      ? 'border-primary bg-gradient-to-br from-primary to-brass-deep text-white shadow-md shadow-primary/25'
                      : 'border-line bg-surface text-text hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm'
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                      isActive ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary'
                    }`}
                  >
                    <AdminIcon paths={iconOf(serviceDef.code)} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold leading-tight">{serviceDef.label}</span>
                      {own.active > 0 ? (
                        <span
                          title={`${own.active} ${plural(own.active, 'акція діє', 'акції діють', 'акцій діють')}`}
                          className={`shrink-0 rounded-full px-1 text-[9px] font-extrabold leading-tight ${
                            isActive ? 'bg-white text-primary' : 'bg-buy text-white'
                          }`}
                        >
                          {own.active}
                        </span>
                      ) : null}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-[10px] leading-tight ${
                        isActive ? 'text-white/80' : 'text-text-muted'
                      }`}
                    >
                      {total
                        ? `${total} ${plural(total, 'акція', 'акції', 'акцій')}${own.active ? ' · діє' : ''}`
                        : 'немає акцій'}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── The campaigns of the open service ───────────────────────────────── */}
      {def ? (
        <section className={CARD}>
          <header className="flex flex-wrap items-start gap-3 border-b border-line px-4 py-4 sm:px-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/25">
              <AdminIcon paths={iconOf(def.code)} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-lg font-bold leading-tight text-text">
                Акції послуги «{def.label}»
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{def.hint}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Chip tone={counts.active ? 'green' : 'muted'}>
                  {counts.active} {plural(counts.active, 'діє', 'діють', 'діють')}
                </Chip>
                {counts.scheduled > 0 ? <Chip tone="gold">{counts.scheduled} заплановано</Chip> : null}
                {counts.paused > 0 ? <Chip>{counts.paused} вимкнено</Chip> : null}
                {counts.ended > 0 ? <Chip>{counts.ended} завершено</Chip> : null}
                <Chip>
                  {terms.length ? `строків у прайсі: ${terms.length}` : 'немає строків у прайсі'}
                </Chip>
              </div>
            </div>
          </header>

          {notice ? (
            <p className="flex items-center gap-1.5 border-b border-line bg-buy/[0.06] px-4 py-2 text-xs font-semibold text-buy sm:px-5">
              <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-3.5 w-3.5 shrink-0" />
              {notice}
            </p>
          ) : null}

          {rows.length ? (
            <ul className="divide-y divide-line">
              {rows.map((promotion) => (
                <PromotionRow
                  key={promotion.id}
                  promotion={promotion}
                  services={services}
                  busy={busyId === promotion.id}
                  error={rowError.id === promotion.id ? rowError.message : ''}
                  actions={actions}
                />
              ))}
            </ul>
          ) : (
            <div className="px-4 py-8 text-center sm:px-5">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary">
                <AdminIcon paths={ICONS.gift} className="h-6 w-6" />
              </span>
              <h3 className="mt-3 font-serif text-base font-bold text-text">
                У «{def.shortLabel}» ще немає акцій
              </h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-text-muted">
                Звичайні ціни діють без змін. Створіть акцію, щоб тимчасово знизити ціну обраних
                строків — після завершення ціна повернеться сама.
              </p>
              <button
                type="button"
                disabled={!terms.length}
                onClick={() => setDialog({ open: true, mode: 'create', draft: newDraft(activeCode, nowMs) })}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-3.5 py-2 text-xs font-bold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <AdminIcon paths={['M12 5v14', 'M5 12h14']} className="h-3.5 w-3.5" />
                Створити акцію
              </button>
              {!terms.length ? (
                <p className="mt-2 text-[11px] text-warn">
                  Спершу додайте хоча б один тариф у «Цінах і тарифах» — знижці нема на що діяти.
                </p>
              ) : null}
            </div>
          )}

          <p className="border-t border-line px-4 py-3 text-[11px] leading-relaxed text-text-muted sm:px-5">
            Акції цієї послуги не змінюють цін інших послуг і не змінюють прайс: у «Цінах і тарифах»
            залишаються звичайні ціни, а знижка діє поверх них лише у своєму вікні.
          </p>
        </section>
      ) : null}

      {/* ── The journal of this service ─────────────────────────────────────── */}
      {journal.length ? (
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">Журнал акцій послуги</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Створення, зміни, вимкнення, дострокове завершення й продовження — кожен крок лишає
                слід.
              </p>
            </div>
            <Chip>{journal.length}</Chip>
          </div>
          <ul className="divide-y divide-line">
            {journal.map((event) => (
              <li
                key={event.id || `${event.promotionId}-${event.at}`}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-2 sm:px-5"
              >
                <span className="min-w-0 text-[11px] leading-relaxed text-text-muted">
                  <span className="font-bold text-text">
                    {AD_PROMOTION_EVENT_LABELS[event.type] || event.label || event.type}
                  </span>
                  {event.payload?.promotion ? ` · ${event.payload.promotion}` : ''}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-text-muted">
                  {dateTime(event.at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ── Prices that were actually charged ───────────────────────────────── */}
      {snapshots.length ? (
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">Ціни, які вже сплатили</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Кожне замовлення зберігає ціну, яка діяла на момент оплати — навіть якщо акція вже
                завершилася.
              </p>
            </div>
            <Chip>{snapshots.length}</Chip>
          </div>
          <ul className="divide-y divide-line">
            {snapshots.map((snapshot) => (
              <li
                key={snapshot.id || `${snapshot.orderId}-${snapshot.serviceKey}`}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-4 py-2 sm:px-5"
              >
                <span className="min-w-0 text-[11px] text-text">
                  {snapshotLine(snapshot)}
                  {snapshot.promotionTitle ? (
                    <span className="text-text-muted"> · «{snapshot.promotionTitle}»</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-text-muted">
                  {dateTime(snapshot.appliedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ── What this screen does and does not touch ────────────────────────── */}
      <section className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] px-4 py-3.5 sm:px-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
          Як це працює
        </p>
        <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-text-muted">
          Акція — це шар над прайсом: звичайні ціни в «Цінах і тарифах» не змінюються, а покупець
          бачить закреслену звичайну ціну, акційну ціну, розмір економії та дату завершення. Коли
          вікно минає, знижка зникає сама. На одну покупку завжди діє лише одна знижка — більша з
          чинних. Замовлення, платежі, квитанції, форма подання оголошення та правила показу VIP і
          ТОП залишаються без змін.
        </p>
        <Link
          to={bannerAdsPath('pricing', 'prices')}
          className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-brass-deep"
        >
          <AdminIcon paths={ICONS.tariff} className="h-3.5 w-3.5" />
          Звичайні ціни — у «Цінах і тарифах»
        </Link>
      </section>

      <AdPromotionDialog
        open={dialog.open}
        mode={dialog.mode}
        initialDraft={dialog.draft}
        serviceKey={activeCode}
        serviceLabel={def?.label || ''}
        terms={terms}
        services={services}
        promotions={promotions}
        now={nowMs}
        onClose={() => setDialog({ open: false, mode: 'create', draft: null })}
        onSubmit={submitDialog}
      />
    </div>
  )
}
