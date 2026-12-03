import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, ICONS, dateTime, money, plural } from './adminNav.js'
import { bannerAdsPath } from './bannerAdsNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import PromotionTariffRow, { ToggleSwitch } from './PromotionTariffRow.jsx'
import {
  changesSummary,
  draftChanges,
  draftOf,
  draftsOf,
  isDirty,
  newRowUid,
  parsePrice,
  savedTariffOf,
  toPayload,
  validateDraft,
} from './adsPricingDraft.js'
import {
  PRICING_MAX_DAYS,
  PRICING_SERVICES,
  dayLabel,
  normalizeDays,
  pricingServiceDef,
} from '../../lib/promotionPricing.js'
import {
  getAdminPromotionPricing,
  savePromotionService,
} from '../../services/promotionPricingApi.js'

// «БАНЕРНА РЕКЛАМА» › ЦІНИ ТА ЗНИЖКИ › ЦІНИ — the owner's price list for
// everything the shop sells as advertising. Reached at
// /admin/banner-ads/pricing/prices (the old /admin/ads/prices redirects here).
//
// SIX SERVICES, SIX INDEPENDENT PRICE LISTS. VIP, ТОП, підняття, виділення,
// банери на сайті and the «тов-баннер» each keep their own list of lengths and
// prices, and each is saved ON ITS OWN — a press on «Зберегти зміни» sends the
// service whose tab is open and nothing else, so two edits can never overwrite
// each other and the five other services stay exactly as they were.
//
// WHAT THE OWNER CAN DO, per service:
//   • change the price of a length;
//   • change the length itself (except on the «тов-баннер», which is sold only
//     for 1, 2, 3, 4, 5, 15 and 30 days — its set is fixed, its prices are not);
//   • add a length, remove a length;
//   • switch one length off without deleting its price;
//   • switch the whole service off, so it is not sold at all.
//
// NO DUPLICATES. A length is the identity of a tariff, so two rows with the same
// number of days are refused here AND on the server (`validatePricingInput`), and
// the «тов-баннер» can never end up with a second price for «7 днів».
//
// NOTHING IS SAVED THAT HAS NOT BEEN CHECKED. The draft lives in this component;
// the store only ever receives whole numbers the panel has already accepted, and
// after a save the screen is rebuilt from the server's own answer — so what the
// owner sees is what the database holds, never an optimistic guess. The save bar
// sticks to the bottom of the screen while there is something to save, and says
// in words what the save will move («7 днів 149 ₴ → 111 ₴»).
//
// This screen does not touch the display rules of VIP and ТОП, the listing form,
// the cabinet, existing orders or existing receipts: it reads and writes the
// price list and nothing else.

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

/** A server answer → the sentence the owner reads. */
function friendlyError(err) {
  const message = String(err?.message || '')
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (match) return match[1]
  if (/\(401\)|Unauthorized/i.test(message)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз, щоб зберегти ціни.'
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return 'Не вдалося зберегти ціни. Спробуйте ще раз.'
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function Chip({ children, tone = 'neutral' }) {
  // The panel's one pill (src/components/ui/StatusChip.jsx), so a price row's
  // state looks exactly like a payment request's.
  return (
    <StatusChip tone={tone} size="xs">
      {children}
    </StatusChip>
  )
}

/** What one service looks like on the site right now (the saved store, never the draft). */
function summaryOf(state, code) {
  const service = (state?.services || []).find((row) => row.code === code)
  const tariffs = (state?.tariffs || []).filter((row) => row.serviceCode === code)
  const active = tariffs.filter((row) => row.active)
  return {
    enabled: service ? service.enabled !== false : true,
    total: tariffs.length,
    active: active.length,
    from: active.length ? Math.min(...active.map((row) => row.price)) : null,
  }
}

/**
 * The bar that decides a save — the one part of the screen that must never be
 * missed, so it sticks to the bottom of the viewport while there is something to
 * save and says IN WORDS what the press will move.
 *
 * Its own component (and exported) so the states it can hold — clean, dirty,
 * invalid, saving, saved, failed — are rendered and checked on their own
 * (tmp/ads-pricing-panel-check.mjs) instead of being trusted by eye.
 */
export function PricingSaveBar({
  dirty = false,
  saving = false,
  saveError = '',
  validationError = '',
  changeLine = '',
  savedAt = null,
  hasTariffs = true,
  onSave,
  onReset,
}) {
  const blocked = !dirty || saving || Boolean(validationError)

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-line px-4 py-3.5 sm:px-5 ${
        dirty
          ? 'sticky bottom-0 z-20 bg-surface/95 shadow-[0_-10px_24px_-18px_rgba(0,0,0,.45)] backdrop-blur'
          : 'bg-bg/60'
      }`}
    >
      <div className="min-w-0 flex-1">
        {saveError ? (
          <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-danger">
            <AdminIcon paths={['M12 9v4', 'M12 17h.01']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {saveError}
          </p>
        ) : validationError && dirty ? (
          <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-danger">
            <AdminIcon paths={['M12 9v4', 'M12 17h.01']} className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {validationError}
          </p>
        ) : dirty ? (
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              Незбережені зміни — натисніть «Зберегти зміни»
            </p>
            {changeLine && (
              <p className="mt-0.5 truncate text-[11px] leading-relaxed text-text-muted" title={changeLine}>
                {changeLine}
              </p>
            )}
          </div>
        ) : savedAt ? (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-buy">
            <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-3.5 w-3.5" />
            Збережено {dateTime(savedAt)}
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-3.5 w-3.5" />
            {hasTariffs ? 'Ціни цієї послуги збережені' : 'У цієї послуги ще немає тарифів'}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={onReset}
          disabled={!dirty || saving}
          className="rounded-lg border border-line bg-surface px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:border-text/25 hover:text-text disabled:cursor-not-allowed disabled:opacity-50"
        >
          Скасувати
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={blocked}
          title={validationError && dirty ? validationError : undefined}
          className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-primary to-brass-deep px-4 py-2 text-xs font-bold text-white shadow-sm shadow-primary/25 transition-all hover:brightness-110 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
          ) : (
            <AdminIcon paths={['M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z', 'M17 21v-8H7v8', 'M7 3v5h8']} className="h-3.5 w-3.5" />
          )}
          Зберегти зміни
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// The screen
// ---------------------------------------------------------------------------

export default function AdsPricingPanel({ initialState = null }) {
  const [state, setState] = useState(initialState)
  const [drafts, setDrafts] = useState(() => (initialState ? draftsOf(initialState) : {}))
  const [activeCode, setActiveCode] = useState(PRICING_SERVICES[0].code)
  const [loading, setLoading] = useState(!initialState)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [savedNote, setSavedNote] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await getAdminPromotionPricing()
      setState(data)
      setDrafts(draftsOf(data))
      setSaveError('')
    } catch (err) {
      setLoadError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // `initialState` is a store handed in from outside (the render check in tmp/
    // and any future server-rendered preview): there is nothing to fetch.
    if (initialState) return
    load()
  }, [load, initialState])

  // A failure or a «saved» line belongs to the service it happened on — opening
  // another tab must not carry it along.
  useEffect(() => {
    setSaveError('')
  }, [activeCode])

  const def = pricingServiceDef(activeCode)
  const draft = drafts[activeCode]
  const history = Array.isArray(state?.history) ? state.history : []

  const validation = useMemo(() => validateDraft(draft, def), [draft, def])
  const dirty = useMemo(() => isDirty(state, activeCode, draft), [state, activeCode, draft])
  const changes = useMemo(
    () => (dirty ? draftChanges(state, activeCode, draft) : null),
    [dirty, state, activeCode, draft],
  )

  // Services with unsaved edits, so a tab can warn before the owner walks away
  // from a price they typed but never saved.
  const dirtyCodes = useMemo(() => {
    const codes = new Set()
    for (const serviceDef of PRICING_SERVICES) {
      if (drafts[serviceDef.code] && isDirty(state, serviceDef.code, drafts[serviceDef.code])) {
        codes.add(serviceDef.code)
      }
    }
    return codes
  }, [drafts, state])

  const patchDraft = useCallback(
    (updater) => {
      setSaveError('')
      setSavedNote(null)
      setDrafts((prev) => ({ ...prev, [activeCode]: updater(prev[activeCode]) }))
    },
    [activeCode],
  )

  function updateRow(uid, patch) {
    patchDraft((current) => ({
      ...current,
      rows: current.rows.map((row) => (row.uid === uid ? { ...row, ...patch } : row)),
    }))
  }

  function removeRow(uid) {
    patchDraft((current) => ({ ...current, rows: current.rows.filter((row) => row.uid !== uid) }))
  }

  function addRow() {
    patchDraft((current) => {
      const used = new Set(current.rows.map((row) => normalizeDays(row.days)).filter(Boolean))
      const longest = Math.max(0, ...used)
      // The next sensible length: a week after the longest one on sale, then the
      // first free number if that is taken. Never a duplicate, never above the cap.
      let days = longest ? longest + 7 : 7
      if (days > PRICING_MAX_DAYS) days = PRICING_MAX_DAYS
      while (used.has(days) && days < PRICING_MAX_DAYS) days += 1
      if (used.has(days)) {
        days = 1
        while (used.has(days) && days <= PRICING_MAX_DAYS) days += 1
      }
      const lastPrice = current.rows.length ? current.rows[current.rows.length - 1].price : '99'
      const rows = [...current.rows, { uid: newRowUid(), days: String(days), price: lastPrice, active: true }]
      rows.sort((a, b) => normalizeDays(a.days) - normalizeDays(b.days))
      return { ...current, rows }
    })
  }

  function resetDraft() {
    setSaveError('')
    setSavedNote(null)
    setDrafts((prev) => ({ ...prev, [activeCode]: draftOf(state, activeCode) }))
  }

  async function handleSave() {
    if (!draft || !def) return
    const check = validateDraft(draft, def)
    if (check.error) {
      setSaveError(check.error)
      return
    }

    setSaving(true)
    setSaveError('')
    try {
      // ONE service per save: the other five are never read-modify-written, so
      // an edit here cannot roll back an edit made on another tab.
      const data = await savePromotionService(activeCode, toPayload(draft))
      setState(data)
      // The screen is rebuilt from the server's answer for THIS service only —
      // unsaved edits on the other tabs survive.
      setDrafts((prev) => ({ ...prev, [activeCode]: draftOf(data, activeCode) }))
      setSavedNote({ code: activeCode, at: new Date().toISOString() })
    } catch (err) {
      setSaveError(friendlyError(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-2xl border border-line bg-surface" />
        <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    )
  }

  if (loadError) {
    return (
      <section className={`${CARD} px-5 py-6`}>
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-danger/10 text-danger">
            <AdminIcon paths={['M12 9v4', 'M12 17h.01', 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z']} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-lg font-bold text-text">Ціни не завантажилися</h2>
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

  const activeSummary = summaryOf(state, activeCode)
  const draftActive = (draft?.rows || []).filter((row) => row.active !== false)
  const draftPrices = draftActive.map((row) => parsePrice(row.price)).filter((v) => Number.isFinite(v))
  const changeLine = changesSummary(changes)

  return (
    <div className="space-y-4">
      {/* ── What this screen is, when the list was last touched, and a way to
             re-read it from the server ─────────────────────────────────────── */}
      <section className={`${CARD} px-4 py-3.5 sm:px-5`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold text-text">Прайс рекламних послуг</h2>
            <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-text-muted">
              Шість послуг — шість окремих прайсів. Виберіть послугу, змініть ціну чи строк і
              збережіть: інші послуги від цього не зміняться.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-[11px] leading-tight text-text-muted">
              {state?.updatedAt ? `оновлено ${dateTime(state.updatedAt)}` : 'ціни ще не змінювалися'}
              <br />
              <span className="text-text-muted/80">валюта — гривня (₴)</span>
            </span>
            <button
              type="button"
              onClick={load}
              disabled={dirtyCodes.size > 0}
              title={
                dirtyCodes.size > 0
                  ? 'Спершу збережіть або скасуйте незбережені зміни'
                  : 'Прочитати ціни з сервера ще раз'
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
            >
              <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
              Оновити
            </button>
          </div>
        </div>
      </section>

      {/* ── The six services as tabs, each with its live state ──────────────── */}
      <section className={CARD}>
        <div className="-mx-1 px-1 table-scroll sm:mx-0 sm:px-0">
          <div
            role="group"
            aria-label="Рекламні послуги"
            className="flex w-max gap-2 p-2.5 sm:w-auto sm:flex-wrap"
          >
            {PRICING_SERVICES.map((serviceDef) => {
              const summary = summaryOf(state, serviceDef.code)
              const isActive = serviceDef.code === activeCode
              const unsaved = dirtyCodes.has(serviceDef.code)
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
                      {unsaved && (
                        <span
                          aria-label="Є незбережені зміни"
                          title="Є незбережені зміни"
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${isActive ? 'bg-white' : 'bg-gold'}`}
                        />
                      )}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-[10px] leading-tight ${
                        isActive ? 'text-white/80' : 'text-text-muted'
                      }`}
                    >
                      {!summary.enabled
                        ? 'послугу вимкнено'
                        : summary.from === null
                          ? 'немає тарифів'
                          : `від ${money(summary.from)} · ${summary.active} ${plural(
                              summary.active,
                              'тариф',
                              'тарифи',
                              'тарифів',
                            )}`}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </section>

      {/* ── The price list of the open service ──────────────────────────────── */}
      {draft && def ? (
        <section id="pricing-service-editor" className={CARD}>
          <header className="flex flex-wrap items-start gap-3 border-b border-line px-4 py-4 sm:px-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold to-primary text-dark shadow-sm shadow-primary/25">
              <AdminIcon paths={iconOf(def.code)} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-lg font-bold leading-tight text-text">{def.label}</h2>
              <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{def.hint}</p>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <Chip tone={draft.enabled ? 'green' : 'red'}>
                  {draft.enabled ? 'продається' : 'не продається'}
                </Chip>
                <Chip>
                  {draft.rows.length} {plural(draft.rows.length, 'тариф', 'тарифи', 'тарифів')}
                </Chip>
                {draftActive.length < draft.rows.length && (
                  <Chip tone="gold">{draft.rows.length - draftActive.length} вимкнено</Chip>
                )}
                {draftPrices.length > 0 && <Chip>від {money(Math.min(...draftPrices))}</Chip>}
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-start gap-1 sm:items-end">
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                Послуга продається
              </span>
              <ToggleSwitch
                checked={draft.enabled}
                disabled={saving}
                label={`Послуга «${def.label}» продається на сайті`}
                onText="Продається"
                offText="Не продається"
                onChange={(next) => patchDraft((current) => ({ ...current, enabled: next }))}
              />
            </div>
          </header>

          {/* One line per length: the price, the switch, the way out. A length
              that already carries a different saved price says what it was. */}
          <ul className="space-y-2 px-4 py-3 sm:px-5">
            {draft.rows.map((row) => {
              const saved = savedTariffOf(state, activeCode, row.days)
              return (
                <PromotionTariffRow
                  key={row.uid}
                  row={row}
                  locked={Boolean(def.lockedDays)}
                  saving={saving}
                  errors={validation.rowErrors[row.uid]}
                  canRemove={draft.rows.length > 1}
                  savedPrice={saved ? saved.price : null}
                  onChange={(patch) => updateRow(row.uid, patch)}
                  onRemove={() => removeRow(row.uid)}
                />
              )
            })}
          </ul>

          {/* The lengths of this service: fixed for the тов-баннер, open otherwise. */}
          <div className="border-t border-line px-4 py-3 sm:px-5">
            {def.lockedDays ? (
              <p className="flex flex-wrap items-center gap-2 text-xs leading-relaxed text-text-muted">
                <span className="inline-flex items-center gap-1 font-semibold text-text">
                  <AdminIcon paths={['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4']} className="h-3.5 w-3.5" />
                  Фіксований набір строків:
                </span>
                {def.lockedDays.map((days) => (
                  <span
                    key={days}
                    className="rounded-lg border border-line bg-bg px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-text"
                  >
                    {dayLabel(days)}
                  </span>
                ))}
                <span className="text-text-muted">
                  — ціну кожного строку можна змінити, а сам строк прибрати чи додати не можна.
                </span>
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={addRow}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/35 bg-primary/5 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                >
                  <AdminIcon paths={['M12 5v14', 'M5 12h14']} className="h-3.5 w-3.5" />
                  Додати тариф
                </button>
                <p className="text-xs leading-relaxed text-text-muted">
                  Новий строк додається з ціною попереднього — впишіть потрібну. Один строк — один
                  тариф, дублів не буде.
                </p>
              </div>
            )}
          </div>

          {/* Save bar: what the save will move, and the two buttons that decide
              it. It follows the owner down the screen while there is something
              to save, so a price typed in a long list is never left behind. */}
          <PricingSaveBar
            dirty={dirty}
            saving={saving}
            saveError={saveError}
            validationError={validation.error}
            changeLine={changeLine}
            savedAt={savedNote?.code === activeCode ? savedNote.at : null}
            hasTariffs={activeSummary.total > 0}
            onSave={handleSave}
            onReset={resetDraft}
          />
        </section>
      ) : null}

      {/* ── The journal of prices that actually moved ───────────────────────── */}
      {history.length > 0 && (
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">Останні зміни цін</h2>
              <p className="mt-0.5 text-xs text-text-muted">
                Кожна збережена ціна лишає тут слід — видно, що було і що стало.
              </p>
            </div>
            <Chip>{history.length}</Chip>
          </div>
          <ul className="divide-y divide-line">
            {history.slice(0, 8).map((row) => {
              const serviceDef = pricingServiceDef(row.serviceCode)
              const up = Number(row.newPrice) > Number(row.oldPrice)
              return (
                <li
                  key={row.id || `${row.serviceCode}-${row.days}-${row.createdAt}`}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-5"
                >
                  <span className="min-w-0 text-xs font-semibold text-text">
                    {serviceDef?.shortLabel || row.serviceCode} · {dayLabel(row.days)}
                  </span>
                  <span className="flex items-center gap-2 text-xs tabular-nums">
                    <span className="text-text-muted line-through">{money(row.oldPrice)}</span>
                    <AdminIcon
                      paths={['M5 12h14', 'M13 6l6 6-6 6']}
                      className="h-3 w-3 text-text-muted/60"
                    />
                    <span className={`font-bold ${up ? 'text-price' : 'text-buy'}`}>
                      {money(row.newPrice)}
                    </span>
                    <span className="text-[11px] text-text-muted">{dateTime(row.createdAt)}</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {/* ── What this screen does and does not touch ────────────────────────── */}
      <section className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] px-4 py-3.5 sm:px-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-primary">
          Як це працює
        </p>
        <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-text-muted">
          Кожна послуга має власний список строків і цін, і зберігається окремо — зміна ціни VIP не
          чіпає ТОП, підняття, виділення чи банери. Збережена ціна діє для нових замовлень. Наявні
          замовлення, квитанції, платежі, форма подання оголошення та правила показу VIP і ТОП
          залишаються без змін. Акції та знижки живуть на вкладці «Знижки»: вони діють поверх цього
          прайсу й не переписують збережені ціни.
        </p>
        <Link
          to={bannerAdsPath('stats')}
          className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:text-brass-deep"
        >
          <AdminIcon paths={['M15 18l-6-6 6-6']} className="h-3.5 w-3.5" />
          Усі вкладки реклами
        </Link>
      </section>
    </div>
  )
}
