import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { listMyPromotions, cancelPromotion } from '../../services/promotionsApi.js'
import { getMyShop } from '../../services/sellersApi.js'
import { liveStatus, daysLeft, isPromoted } from '../../lib/promotions.js'
import { listingTier, tierDaysLeft } from '../../lib/listingTiers.js'
import { normalizeMedia } from '../../lib/media.js'
import { money } from '../../lib/wallet.js'
import { useWallet } from '../../store/walletStore.jsx'
import PromoteDialog from '../promotion/PromoteDialog.jsx'
import {
  daysLeftLabel,
  expiryLabel,
  placementLabel,
  planLabel,
  plural,
} from '../promotion/promotionPlans.js'

// «Мої просування» — every promotion the seller has bought, in the account.
//
// The top block is the action: pick one of your published listings and push it
// to the top. The price is paid from the balance, so the same card shows what
// is on it and offers the top-up when the money is short.
//
// Below it, what is running right now — how many days are left, where the
// listing is shown and when it ends, with a button to stop it — and then the
// history, so a seller can see what they paid for and when it finished.
//
// The status is recomputed from the end date on every render (`liveStatus`), so
// a promotion that ran out overnight reads as «Завершилось» without anyone
// having to touch the record.

const BASE_PATH = {
  boxes: '/box',
  pallets: '/pallet',
  electronics: '/electronics',
  clothing: '/clothing',
  shoes: '/shoes',
  furniture: '/furniture',
  cars: '/cars',
  realestate: '/realestate',
  services: '/services',
  kids: '/kids',
  other: '/other',
}

const STATUS_META = {
  active: { label: 'Активне', chip: 'border-buy/30 bg-buy/10 text-buy', dot: 'bg-buy' },
  expired: { label: 'Завершилось', chip: 'border-line bg-bg text-text-muted', dot: 'bg-text-muted' },
  cancelled: { label: 'Скасоване', chip: 'border-sold/30 bg-sold/10 text-sold', dot: 'bg-sold' },
}

function StatusChip({ status }) {
  const meta = STATUS_META[status] || STATUS_META.expired
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-sans text-[11px] font-bold ${meta.chip}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  )
}

// A listing can only be pushed once the owner has published it — the server
// refuses anything else, so the picker shows the published ones only.
const isPublished = (product) =>
  ['approved', 'auto_approved'].includes(String(product?.moderationStatus))

// What a promotion row bought: one of the two paid rows (VIP / ТОП) or, for a
// row bought before the tiers existed, the old placement + plan pair.
function promotionLine(row) {
  if (row?.tier === 'vip') return 'VIP-об’явлення'
  if (row?.tier === 'top') return 'ТОП-об’явлення'
  return `${placementLabel(row?.placement)} · ${planLabel(row?.plan)}`
}

export default function PromotionsPanel() {
  const [rows, setRows] = useState([])
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [confirmId, setConfirmId] = useState('')
  // The listing whose promotion sheet is open, or null.
  const [promoting, setPromoting] = useState(null)
  // The balance pays for the promotion — the same number as in «Платежі».
  const { balance, refresh: refreshWallet } = useWallet()

  const reload = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      // The promotions and the listings that can be promoted are read together:
      // one screen, one loading state.
      const [promotions, shop] = await Promise.all([
        listMyPromotions().catch(() => []),
        getMyShop().catch(() => null),
      ])
      setRows(Array.isArray(promotions) ? promotions : [])
      setListings(Array.isArray(shop?.products) ? shop.products : [])
      setError('')
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити рекламу')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    reload()
  }, [reload])

  // A fresh balance when the section opens, so the price of a plan is compared
  // with the money that is really there.
  useEffect(() => {
    refreshWallet?.()
  }, [refreshWallet])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 6000)
    return () => clearTimeout(timer)
  }, [notice])

  // The status is the one each promotion has right now, not the stored one.
  const withStatus = useMemo(
    () => rows.map((row) => ({ ...row, live: liveStatus(row) })),
    [rows]
  )
  const active = withStatus.filter((row) => row.live === 'active')
  const history = withStatus.filter((row) => row.live !== 'active')
  const spent = withStatus
    .filter((row) => row.live !== 'cancelled')
    .reduce((sum, row) => sum + (Number(row.price) || 0), 0)

  // What the picker offers: published listings, the promoted ones first so a
  // seller can extend what is already running.
  const promotable = useMemo(
    () =>
      listings
        .filter(isPublished)
        .slice()
        .sort((a, b) => {
          const promotedDiff = Number(isPromoted(b)) - Number(isPromoted(a))
          if (promotedDiff !== 0) return promotedDiff
          return String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
        }),
    [listings]
  )

  async function stop(row) {
    setBusyId(row.id)
    try {
      await cancelPromotion(row.id)
      setConfirmId('')
      setNotice(`Рекламу «${row.listingName}» зупинено — позначка ТОП зникла.`)
      await reload()
    } catch (err) {
      setError(err.message || 'Не вдалося зупинити рекламу')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-5">
      {/* Head */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl font-extrabold tracking-tight text-text">
            Мої рекламні об’явлення
          </h2>
          <p className="mt-1 text-[13px] text-text-muted">
            {active.length} {plural(active.length, ['активне', 'активні', 'активних'])} ·{' '}
            {history.length} у {plural(history.length, ['історії', 'історії', 'історії'])} ·{' '}
            витрачено {money(spent)}
          </p>
        </div>
        <Link
          to="/account?tab=listings"
          className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
        >
          Мої товари
        </Link>
      </div>

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-buy/30 bg-buy/10 px-3.5 py-2.5">
          <p className="font-sans text-sm text-buy">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="font-sans text-xs font-bold text-buy/70 hover:text-buy"
          >
            Закрити
          </button>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-sold/30 bg-sold/10 px-3.5 py-2.5 font-sans text-sm text-sold">
          {error}
        </p>
      )}

      {/* --- Рекламувати: pick a listing, pay from the balance ---------------- */}
      <section className="rounded-2xl border border-line bg-surface p-4 shadow-lg shadow-primary/5 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-serif text-lg font-extrabold text-text">
              Рекламувати об’явлення
            </h3>
            <p className="mt-1 max-w-lg font-sans text-[12px] leading-relaxed text-text-muted">
              Об’явлення публікується у звичайному режимі. Оберіть VIP або ТОП — і воно підніметься
              на головній сторінці. Далі відкриється сторінка оплати: з балансу або переказом на
              картку.
            </p>
          </div>

          {/* The money that pays for it, right next to the button */}
          <div className="flex items-center gap-2 rounded-xl border border-line bg-bg px-3 py-2">
            <span className="font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
              Баланс
            </span>
            <span className="font-sans text-sm font-extrabold tabular-nums text-price">
              {money(balance)}
            </span>
            <Link
              to="/account/payments"
              className="rounded-lg bg-buy px-2.5 py-1 font-sans text-[11px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              Поповнити
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="mt-4 space-y-2">
            {[0, 1].map((row) => (
              <div key={row} className="h-16 animate-pulse rounded-xl bg-bg" />
            ))}
          </div>
        ) : promotable.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-line bg-bg px-4 py-8 text-center">
            <p className="font-sans text-sm font-bold text-text">
              Немає опублікованих об’явлень
            </p>
            <p className="mx-auto mt-1 max-w-sm font-sans text-[12px] leading-relaxed text-text-muted">
              Рекламувати можна лише те, що вже в каталозі. Додайте товар — і після перевірки він
              з’явиться тут.
            </p>
            <Link
              to="/account?tab=listings&new=1"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              Додати товар
            </Link>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {promotable.map((product) => {
              const cover = normalizeMedia(product.images, product.video)[0] || null
              const tier = listingTier(product)
              return (
                <li
                  key={product.id}
                  className="flex items-center gap-3 rounded-xl border border-line bg-bg/60 p-2.5 transition-colors hover:border-primary/30"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                    {cover ? (
                      <img
                        src={cover.url}
                        alt={product.name}
                        width={cover.width || 96}
                        height={cover.height || 96}
                        loading="lazy"
                        style={{ backgroundColor: cover.avgColor || '#EFEDE8' }}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center font-sans text-[10px] text-text-muted">
                        фото
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-1 font-sans text-[13px] font-bold text-text">
                      {product.name}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 font-sans text-[11px] text-text-muted">
                      <span className="font-semibold text-text">{money(product.price)}</span>
                      {listingTier(product) !== 'none' ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-sans text-[9px] font-extrabold uppercase tracking-[0.08em] text-white ${
                            listingTier(product) === 'vip'
                              ? 'bg-gradient-to-br from-brass-light to-primary'
                              : 'bg-buy'
                          }`}
                        >
                          {listingTier(product) === 'vip' ? 'VIP' : 'ТОП'} ·{' '}
                          {tierDaysLeft(product)}{' '}
                          {plural(tierDaysLeft(product), ['день', 'дні', 'днів'])}
                        </span>
                      ) : (
                        <span>не просувається</span>
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPromoting(product)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-buy px-3 py-2 font-sans text-xs font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 19V5" />
                      <path d="M5 12l7-7 7 7" />
                    </svg>
                    {tier !== 'none' ? 'Продовжити' : 'Рекламувати'}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((row) => (
            <div key={row} className="h-24 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      ) : (
        <>
          {/* Running now */}
          <section>
            <h3 className="font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Зараз працює
            </h3>
            {active.length === 0 ? (
              <div className="mt-2 rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
                <p className="font-sans text-base font-bold text-text">Активної реклами немає</p>
                <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-text-muted">
                  Оберіть об’явлення у блоці «Рекламувати об’явлення» вище — воно підніметься в ряд
                  VIP або ТОП на головній сторінці.
                </p>
                <Link
                  to="/account?tab=listings"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-buy px-5 py-2.5 font-sans text-sm font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
                >
                  До моїх товарів
                </Link>
              </div>
            ) : (
              <ul className="mt-2 space-y-3">
                {active.map((row) => {
                  const left = daysLeft(row.endAt)
                  return (
                    <li
                      key={row.id}
                      className="rounded-xl border border-buy/30 bg-surface p-4 shadow-sm shadow-buy/5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.1em] text-text-muted">
                            {promotionLine(row)}
                          </p>
                          <h4 className="mt-0.5 line-clamp-2 font-sans text-sm font-bold leading-snug text-text sm:text-[15px]">
                            {row.listingName || 'Об’явлення'}
                          </h4>
                        </div>
                        <StatusChip status={row.live} />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-sans text-[12px] text-text-muted">
                        <span className="font-bold text-buy">
                          {daysLeftLabel(row.endAt)}
                        </span>
                        <span>до {expiryLabel(row.endAt)}</span>
                        <span>{money(row.price)}</span>
                      </div>

                      {/* How much of the paid time is left */}
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-bg">
                        <div
                          className="h-full rounded-full bg-buy transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.round((left / Math.max(1, Number(row.days) || 1)) * 100)
                            )}%`,
                          }}
                        />
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Link
                          to={`${BASE_PATH[row.collection] || '/catalog'}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                        >
                          У розділі
                        </Link>
                        {confirmId === row.id ? (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => stop(row)}
                              disabled={busyId === row.id}
                              className="rounded-lg bg-sold px-3 py-1.5 font-sans text-xs font-bold text-white transition-all hover:brightness-110 disabled:opacity-60"
                            >
                              {busyId === row.id ? 'Зупиняємо…' : 'Так, зупинити'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId('')}
                              className="rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text-muted hover:text-text"
                            >
                              Ні
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmId(row.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 font-sans text-xs font-semibold text-text-muted transition-colors hover:border-sold/50 hover:text-sold"
                          >
                            Зупинити
                          </button>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* History */}
          {history.length > 0 && (
            <section>
              <h3 className="font-sans text-[11px] font-bold uppercase tracking-[0.16em] text-text-muted">
                Історія
              </h3>
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
                {history.map((row) => (
                  <li key={row.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-sans text-sm font-semibold text-text">
                        {row.listingName || 'Об’явлення'}
                      </p>
                      <p className="mt-0.5 font-sans text-[11px] text-text-muted">
                        {promotionLine(row)} · до {expiryLabel(row.endAt)}
                      </p>
                    </div>
                    <span className="font-sans text-sm font-bold tabular-nums text-price">
                      {money(row.price)}
                    </span>
                    <StatusChip status={row.live} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="rounded-xl border border-line bg-surface px-4 py-3 font-sans text-[12px] leading-relaxed text-text-muted">
        <span className="font-bold text-text">Як працює реклама.</span> Кожне об’явлення
        публікується у звичайному режимі. VIP ставить його в перший ряд на головній сторінці, ТОП — у
        другий. Дні додаються до поточного терміну, а зупинити рекламу можна будь-коли — позначка
        зникне одразу. Списуємо з балансу, а якщо його не вистачить — покажемо реквізити картки
        для переказу. Кожна витрата видна в «Платежах».
      </p>

      {/* The same chooser as on the listing page: pick VIP or ТОП here, pay on
          the receipt screen it leads to. */}
      <PromoteDialog
        open={Boolean(promoting)}
        listing={promoting}
        onClose={() => setPromoting(null)}
      />
    </div>
  )
}
