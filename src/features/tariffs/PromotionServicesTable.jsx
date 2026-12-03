import {
  hryvnia,
  placementLabel,
  serviceDaysLabel,
  servicePriceLabel,
} from '../../lib/tariffs.js'
import { PageColumn, PageHead } from '../../components/layout/PageShell.jsx'
import { PromoNote, PromoPrice } from '../../components/ui/PromoPrice.jsx'

// The paid promotion services — a ruled table, not a row of cards.
//
// Packages answer «скільки публікацій», services answer «підняти одне
// об’явлення». Two different questions, so two different rhythms on the page:
// the packages are the ladder above, the services are this hairline-ruled
// table, where every line reads left to right — what it is, where it shows,
// for how long, how much, buy.
//
// Rows are 10–12px tall of padding and share one five-column grid, so the
// prices line up in a single vertical rule down the card and the «Придбати»
// buttons form one column on the right. Nothing is a card, nothing is a tile:
// a list of prices should be readable as a list.
//
// On a phone the same rows fold into blocks with the labelled facts folded into
// one line under the name, so nothing is hidden and nothing is squeezed into
// three-word columns.

function ArrowRight() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path d="M13 6l6 6-6 6" />
    </svg>
  )
}

const GRID = 'lg:grid-cols-[minmax(0,1fr)_9rem_4.5rem_5.5rem_7rem]'

export default function PromotionServicesTable({ services = [], loading = false, promoOf = null, onBuy }) {
  return (
    <section id="services" className="scroll-mt-24 border-t border-line bg-bg">
      <PageColumn className="py-5 sm:py-6">
        <PageHead
          kicker="Послуги просування"
          kickerClassName="text-primary"
          title="Підняти одне об’явлення"
          titleAs="h2"
          lead="Кожну послугу можна купити окремо, без пакета. Оплата з балансу проходить одразу, переказ на картку — після підтвердження власником."
          leadClassName="max-w-lg"
        />

        <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface">
          {/* Column headings — a wide screen only, where the row really is a table */}
          <div
            className={`hidden border-b border-line bg-bg/60 px-3 py-1.5 lg:grid lg:items-center lg:gap-3 ${GRID}`}
          >
            <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Послуга
            </span>
            <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Де показується
            </span>
            <span className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Термін
            </span>
            <span className="text-right font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Ціна
            </span>
            <span className="sr-only">Купити</span>
          </div>

          {loading ? (
            <div className="divide-y divide-line">
              {[0, 1, 2].map((key) => (
                <div key={key} className="px-3 py-3">
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-black/5" />
                  <div className="mt-1.5 h-3 w-4/5 animate-pulse rounded bg-black/5" />
                </div>
              ))}
            </div>
          ) : services.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="font-sans text-[12.5px] font-bold text-text">
                Послуги тимчасово недоступні
              </p>
              <p className="mx-auto mt-1 max-w-sm font-sans text-[11.5px] leading-relaxed text-text-muted">
                Власник сайту вимкнув окремі послуги просування. Пакети публікацій працюють як
                звичайно.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {services.map((service) => {
                const promo = promoOf?.(service) || null
                return (
                <li
                  key={service.id}
                  className={`px-3 py-2.5 transition-colors duration-200 hover:bg-bg/50 lg:grid lg:items-center lg:gap-3 ${GRID}`}
                >
                  <div className="min-w-0">
                    <h3 className="font-sans text-[12.5px] font-bold leading-snug text-text">
                      {service.name}
                    </h3>
                    {service.description && (
                      <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">
                        {service.description}
                      </p>
                    )}
                    {/* Phone: the facts that have no column of their own */}
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-sans text-[11px] text-text-muted lg:hidden">
                      <span>{placementLabel(service.placement)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{serviceDaysLabel(service)}</span>
                      <span aria-hidden="true">·</span>
                      <PromoPrice
                        basePrice={promo?.basePrice ?? service.price}
                        price={promo?.price ?? service.price}
                        saving={promo?.saving || 0}
                      />
                    </p>
                    {promo && (
                      <PromoNote
                        title={promo.title}
                        endsLabel={promo.endsLabel}
                        saving={promo.saving}
                        className="mt-0.5 lg:hidden"
                      />
                    )}
                  </div>

                  <p className="mt-1.5 hidden font-sans text-[11px] leading-snug text-text-muted lg:mt-0 lg:block">
                    {placementLabel(service.placement)}
                  </p>
                  <p className="hidden font-sans text-[11px] text-text lg:block">
                    {serviceDaysLabel(service)}
                  </p>
                  <div className="hidden text-right lg:block">
                    <PromoPrice
                      basePrice={promo?.basePrice ?? service.price}
                      price={promo?.price ?? service.price}
                      saving={promo?.saving || 0}
                      size="sm"
                    />
                    {promo && (
                      <PromoNote
                        title={promo.title}
                        endsLabel={promo.endsLabel}
                        saving={promo.saving}
                        className="mt-0.5 text-right"
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onBuy?.(service)}
                    title={servicePriceLabel(service)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg border border-primary/45 px-2.5 py-1.5 font-sans text-[11.5px] font-bold text-primary transition-all duration-200 hover:bg-primary hover:text-white active:scale-[0.98] lg:mt-0 lg:w-auto"
                  >
                    Придбати
                    <ArrowRight />
                  </button>
                </li>
                )
              })}
            </ul>
          )}
        </div>

        <p className="mt-2 font-sans text-[11px] leading-relaxed text-text-muted">
          Термін починається з дня підтвердження оплати. Якщо об’явлення вже в платному ряді, нові
          дні додаються до решти — оплачений час не згорає.
        </p>
      </PageColumn>
    </section>
  )
}
