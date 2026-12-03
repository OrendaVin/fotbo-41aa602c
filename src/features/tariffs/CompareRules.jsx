import { listingsLabel } from '../../lib/tariffs.js'
import { PageColumn, PageHead } from '../../components/layout/PageShell.jsx'

// «Як це працює» — the rules of the ladder, told in numbers.
//
// Five short rules, each with its own brass numeral and a hairline rule above
// it: the editorial counterweight to the boxes above. The numbers that can be
// read from the owner's data are read from it (the free quota, the number of
// paid services), so a rule never states something the plans do not.
//
// Two tight columns on a desktop, one on a phone — 12px between the rules of a
// row, not 24px: this is a footnote sheet, and air here would only delay the
// questions below.

export default function CompareRules({ plans = [], services = [], freeListings = 2 }) {
  const paidPlans = plans.filter((plan) => Number(plan.price) > 0)
  const freePlan = plans.find((plan) => Number(plan.price) === 0) || null
  const quota = freePlan ? Number(freePlan.listings) || freeListings : freeListings

  const rules = [
    {
      title: 'Перші об’явлення — безкоштовно',
      text: `Кожен продавець починає з пакета FREE: ${listingsLabel(
        quota
      )} без оплати. Каталог, фото й опис — ті самі, що й у платних пакетах.`,
    },
    {
      title: 'Пакет збільшує ліміт, а не забирає його',
      text: paidPlans.length
        ? `Купуєте пакет — ліміт публікацій стає більшим: від ${listingsLabel(
            Number(paidPlans[0].listings) || 0
          )} до ${listingsLabel(Number(paidPlans[paidPlans.length - 1].listings) || 0)}. Купувати можна будь-коли.`
        : 'Купуєте пакет — ліміт публікацій стає більшим. Купувати можна будь-коли.',
    },
    {
      title: 'Просування можна купити окремо',
      text: services.length
        ? `VIP, ТОП, виділення в розділі та разова публікація продаються і без пакета — ${services.length} послуг у списку вище.`
        : 'VIP і ТОП продаються і без пакета — підняти можна одне об’явлення.',
    },
    {
      title: 'Баланс проходить одразу, переказ — після перевірки',
      text: 'Послугу просування можна оплатити з балансу — вона вмикається в ту саму хвилину. Пакет оплачується переказом: ви отримуєте готовий рахунок із сумою й реквізитами, прикріплюєте квитанцію, а тариф активується після підтвердження власником — зазвичай це кілька годин у робочий час.',
    },
    {
      title: 'Оплачений час не згорає',
      text: 'Якщо об’явлення вже стоїть у VIP або ТОП, новий термін додається до залишку. Скасувати просування можна в кабінеті — невикористані дні зберігаються на об’явленні.',
    },
  ]

  return (
    <section className="border-t border-line bg-surface">
      <PageColumn className="py-5 sm:py-6">
        <PageHead
          kicker="Правила"
          kickerClassName="text-primary"
          title="Як це працює"
          titleAs="h2"
          lead="П’ять правил, за якими рахуються публікації, просування й оплата."
          leadClassName="max-w-md"
        />

        <ol className="mt-3 grid gap-x-8 gap-y-3 md:grid-cols-2">
          {rules.map((rule, index) => (
            <li key={rule.title} className="border-t border-line pt-2">
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-[13px] font-extrabold tabular-nums text-primary">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <h3 className="font-sans text-[12px] font-bold leading-snug text-text">
                  {rule.title}
                </h3>
              </div>
              <p className="mt-0.5 pl-6 font-sans text-[11.5px] leading-relaxed text-text-muted">
                {rule.text}
              </p>
            </li>
          ))}
        </ol>
      </PageColumn>
    </section>
  )
}
