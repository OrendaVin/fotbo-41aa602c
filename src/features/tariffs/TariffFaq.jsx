import { useState } from 'react'
import { planPriceLabel, servicePriceLabel } from '../../lib/tariffs.js'
import { PageColumn, PageHead } from '../../components/layout/PageShell.jsx'

// «Питання про оплату» — the accordion at the end of the page.
//
// Six questions a seller actually asks before paying, answered in the owner's
// voice. The answers that carry numbers (the cheapest package, the cheapest
// service) read them from the same rows the ladder prints, so the accordion can
// never quote a price the table does not show.
//
// A question row is 12px of text in 10px of padding with a hairline between
// rows — the page ends in a list, not in six stacked cards. Only one answer is
// open at a time, so the sheet never grows taller than the reader asked for.

export default function TariffFaq({ plans = [], services = [] }) {
  const [openId, setOpenId] = useState('')

  const paidPlans = plans.filter((plan) => Number(plan.price) > 0)
  const cheapestPlan = paidPlans[0] || null
  const cheapestService = services[0] || null

  const items = [
    {
      id: 'difference',
      question: 'Чим пакет відрізняється від послуги просування?',
      answer:
        'Пакет збільшує, скільки об’явлень ви можете тримати на сайті, і у старших пакетах уже містить місця у VIP або ТОП. Послуга просування стосується одного конкретного об’явлення: ви купуєте йому місце в ряді або додаткову публікацію. Пакет купують раз, коли товарів стало більше; послугу — коли треба підняти один товар вище.',
    },
    {
      id: 'end',
      question: 'Що буде, коли публікації в пакеті закінчаться?',
      answer:
        'Уже опубліковані об’явлення залишаються на сайті й у каталозі. Нові не додаються, доки не купите наступний пакет або разову публікацію. Нічого не видаляється автоматично: ви самі вирішуєте, які об’явлення прибрати, щоб звільнити місце.',
    },
    {
      id: 'term',
      question: 'На скільки днів купується VIP або ТОП?',
      answer:
        cheapestService
          ? `Термін кожної послуги вказано в таблиці — наприклад, «${cheapestService.name}» діє ${servicePriceLabel(
              cheapestService
            )}. Відлік починається з дня, коли оплату підтверджено, а якщо об’явлення вже в ряді, нові дні додаються до залишку.`
          : 'Термін кожної послуги вказано в таблиці просування. Відлік починається з дня підтвердження оплати.',
    },
    {
      id: 'payment',
      question: 'Як оплатити пакет?',
      answer:
        'Натисніть «Купити» на вибраному пакеті — одразу відкриється готовий рахунок: номер замовлення, назва тарифу, кількість публікацій, термін дії, сума до сплати, призначення платежу й реквізити для переказу. Нічого вписувати вручну не потрібно. Переказуєте суму, прикріплюєте квитанцію та натискаєте «Відправити оплату на перевірку» — тариф вмикається після підтвердження власником.',
    },
    {
      id: 'refund',
      question: 'Чи можна повернути гроші за пакет?',
      answer:
        'Якщо пакет ще не активовано (переказ не підтверджено), покупку можна скасувати — гроші не списуються. Уже активований пакет і запущене просування не повертаються: саме тому ми не вмикаємо ряд до підтвердження оплати. Спірні випадки вирішує власник сайту в переписці.',
    },
    {
      id: 'change',
      question: 'Чи можна перейти на інший пакет?',
      answer:
        cheapestPlan
          ? `Так, у будь-який момент — наприклад, на старший пакет від ${planPriceLabel(
              cheapestPlan
            )}. Новий пакет починає діяти одразу після оплати й замінює попередній ліміт; залишок часу просувань, які вже працюють, не зникає.`
          : 'Так, у будь-який момент. Новий пакет починає діяти одразу після оплати й замінює попередній ліміт.',
    },
  ]

  return (
    <section id="faq" className="scroll-mt-24 border-t border-line bg-bg">
      <PageColumn className="py-5 sm:py-6">
        <PageHead
          kicker="Питання"
          kickerClassName="text-primary"
          title="Про оплату й терміни"
          titleAs="h2"
          lead="Не знайшли відповідь — напишіть у Telegram, відповімо про конкретне об’явлення."
          leadClassName="max-w-md"
        />

        <ul className="mt-3 divide-y divide-line border-y border-line">
          {items.map((item) => {
            const open = openId === item.id
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(open ? '' : item.id)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors duration-200 hover:text-primary"
                >
                  <span className="font-sans text-[12.5px] font-bold leading-snug text-text">
                    {item.question}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-all duration-200 ${
                      open
                        ? 'rotate-180 border-primary bg-primary text-white'
                        : 'border-line bg-surface text-text-muted'
                    }`}
                  >
                    <svg
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </span>
                </button>
                <div
                  className={`grid transition-all duration-300 ease-out ${
                    open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="max-w-3xl pb-2.5 pr-7 font-sans text-[11.5px] leading-relaxed text-text-muted">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </PageColumn>
    </section>
  )
}
