import { Link } from 'react-router-dom'
import {
  bundledSlotsLabel,
  hryvnia,
  listingsLabel,
  planPriceLabel,
  serviceDaysLabel,
} from '../../lib/tariffs.js'
import { AdminIcon, money, plural } from './adminNav.js'

// «Тарифи та просування» — the numbers of the money side of the site, and a
// preview of the page a seller actually sees.
//
// This block sits at the TOP of the tariff screen (see TariffsPanel.jsx) and
// answers four questions in a glance: how many packages are on sale, what the
// prices are, which services are sold on top, and how much the site has earned
// from them. Everything is derived from the rows themselves, so the panel can
// never announce a price the storefront does not show.

function Stat({ label, value, hint, tone = 'text-text' }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-2.5 py-2">
      <p className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-text-muted">{label}</p>
      <p className={`font-serif text-lg font-extrabold leading-tight tabular-nums ${tone}`}>{value}</p>
      {hint && <p className="text-[10px] leading-snug text-text-muted">{hint}</p>}
    </div>
  )
}

export default function TariffsOverview({ plans = [], services = [], purchases = [] }) {
  const livePlans = plans.filter((plan) => plan.active)
  const liveServices = services.filter((service) => service.active)
  const paid = purchases.filter((row) => String(row.status || '') === 'paid')
  const earned = paid.reduce((sum, row) => sum + (Number(row.amount) || 0), 0)

  const prices = livePlans.map((plan) => Number(plan.price) || 0).filter((price) => price > 0)
  const cheapest = prices.length ? Math.min(...prices) : 0
  const priciest = prices.length ? Math.max(...prices) : 0
  const freePlan = livePlans.find((plan) => !Number(plan.price))

  const popular = livePlans.find((plan) => plan.isPopular)
  const cheapestService = liveServices.length
    ? liveServices.reduce((min, service) =>
        Number(service.price) < Number(min.price) ? service : min,
      )
    : null

  return (
    <section className="ledger-panel p-3.5 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-serif text-base font-extrabold tracking-tight text-text">Як це виглядає зараз</h2>
          <p className="mt-0.5 max-w-2xl text-[11px] leading-snug text-text-muted">
            Ціни й ліміти, які продавець бачить на сторінці «Тарифи та просування». Змінюйте їх нижче — сторінка
            оновиться одразу після збереження.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/admin/tariffs/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="receipt" className="h-3 w-3" />
            Замовлення та квитанції
          </Link>
          <Link
            to="/tariffs"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            Сторінка на сайті
            <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Пакетів на продажу"
          value={`${livePlans.length} з ${plans.length}`}
          hint={
            freePlan
              ? `Безкоштовний — ${freePlan.name}`
              : 'Безкоштовного пакета немає: перша публікація платна'
          }
        />
        <Stat
          label="Ціна пакетів"
          value={prices.length ? `${hryvnia(cheapest)} – ${hryvnia(priciest)}` : '—'}
          hint={
            popular
              ? `Рекомендований — ${popular.name}`
              : 'Рекомендований пакет не вибрано — жодна картка не піднята'
          }
        />
        <Stat
          label="Послуг просування"
          value={`${liveServices.length} з ${services.length}`}
          hint={
            cheapestService
              ? `Від ${hryvnia(cheapestService.price)} · ${serviceDaysLabel(cheapestService)}`
              : 'Послуг на продажу немає — купити VIP чи ТОП неможливо'
          }
        />
        <Stat
          label="Куплено на суму"
          value={money(earned)}
          hint={`${paid.length} ${plural(paid.length, 'оплачена покупка', 'оплачені покупки', 'оплачених покупок')} за весь час`}
          tone="text-buy"
        />
      </div>

      {/* The ladder — the packages in the order the seller meets them. The
          recommended one is lifted and stamped, exactly as on the site. */}
      {plans.length > 0 && (
        <div className="mt-3">
          <p className="text-[9.5px] font-bold uppercase tracking-[0.13em] text-text-muted">
            Сходинки пакетів — як на сторінці
          </p>
          <div className="no-scrollbar -mx-1 mt-1.5 flex items-stretch gap-1.5 overflow-x-auto px-1 pt-2 pb-1">
            {plans.map((plan) => (
              <Link
                key={plan.id}
                to={`/admin/tariffPlans/${plan.id}`}
                className={`relative flex min-w-[128px] flex-1 flex-col justify-between rounded-lg border px-2.5 py-1.5 transition-all duration-200 ${
                  plan.isPopular
                    ? '-mt-2 border-primary bg-primary/5 shadow-md shadow-primary/20'
                    : 'border-line bg-bg/60 hover:border-primary/40 hover:bg-surface'
                } ${plan.active ? '' : 'opacity-60'}`}
              >
                {plan.isPopular && (
                  <span className="absolute -top-2 left-2 rounded bg-brass-light px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.1em] text-dark">
                    Найпопулярніший
                  </span>
                )}
                <span className="font-serif text-[12.5px] font-extrabold tracking-tight text-text">{plan.name}</span>
                <span className="text-[11.5px] font-bold tabular-nums text-price">{planPriceLabel(plan)}</span>
                <span className="text-[9.5px] leading-snug text-text-muted">
                  {listingsLabel(plan.listings)}
                  {bundledSlotsLabel(plan) ? ` · ${bundledSlotsLabel(plan)}` : ''}
                </span>
                {!plan.active && (
                  <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-text-muted">
                    Знято з продажу
                  </span>
                )}
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
