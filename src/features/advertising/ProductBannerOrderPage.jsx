// Сторінка замовлення «Тов-баннера» — /advertising/product-banner
//
// ЩО ТУТ ПРОДАЄТЬСЯ. Одне рекламне місце: смуга на сторінці кожного
// оголошення, просто перед блоком «Інші оголошення продавця та схожі товари».
// На компʼютері це 1200 × 200, на телефоні — 600 × 300, і покупець завантажує
// обидві версії.
//
// ХТО КУПУЄ. Гість без акаунта й зареєстрований продавець проходять ту саму
// форму: реєстрація не потрібна ніде на цьому шляху, а дані акаунта лише
// підставляються в поля.
//
// ЦІНА — З ПРАЙСА, НЕ З ЕКРАНА. Сторінка читає GET /api/product-banner/offer і
// друкує рівно ті строки, ціни й акції, якими сервер потім порахує замовлення.
// Оформлення створює замовлення з номером і веде на його сторінку оплати — там
// реквізити, квитанція і стан. Ніщо не активується до підтвердження оплати
// власником: банер зʼявляється на сайті тільки після нього.
//
// СТОРІНКА НЕ ХОВАЄ УМОВ. Скільки коштує, що буде показано, коли почнеться
// показ, коли він зникне і як перевірити замовлення без акаунта — усе сказано
// тут, до натискання кнопки.

import { useCallback, useEffect } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import PageShell, { PageHead } from '../../components/layout/PageShell.jsx'
import { scrollToTop } from '../../lib/scroll.js'
import useBannerQuote, { bannerPaymentPath, moneyLabel } from './useBannerQuote.js'
import BannerOrderForm from './BannerOrderForm.jsx'

/** Чотири кроки покупки — так, як їх проходить покупець. */
const STEPS = [
  {
    title: 'Строк і зображення',
    text: 'Оберіть строк і завантажте дві версії банера — широку та для телефона.',
  },
  {
    title: 'Номер і рахунок',
    text: 'Замовлення одразу отримує номер; на пошту приходить рахунок із сумою.',
  },
  {
    title: 'Переказ і квитанція',
    text: 'Переказали суму — прикріпіть квитанцію на сторінці замовлення.',
  },
  {
    title: 'Показ на сайті',
    text: 'Власник підтвердив оплату — банер показується куплений строк і знімається сам.',
  },
]

/** Один рядок специфікації — підпис зверху, значення знизу. */
function Spec({ label, value }) {
  return (
    <div className="min-w-0">
      <dt className="font-sans text-[9px] font-bold uppercase tracking-[0.14em] text-text-muted">
        {label}
      </dt>
      <dd className="mt-0.5 font-sans text-[12px] font-semibold leading-snug tabular-nums text-text">
        {value}
      </dd>
    </div>
  )
}

/**
 * Схема місця: сторінка оголошення, у якій золотою рамкою позначено рядок під
 * описом. Намальовано CSS, без зображень — схема лишається чіткою на будь-якому
 * екрані й ніколи не показує чужий банер замість вашого.
 */
function PlaceScheme() {
  return (
    <figure className="rounded-xl border border-line bg-bg p-2.5">
      <div className="rounded-lg border border-line bg-surface p-2.5">
        <div className="flex items-start gap-2">
          <div aria-hidden="true" className="h-8 w-8 shrink-0 rounded bg-text-muted/15" />
          <div aria-hidden="true" className="min-w-0 flex-1 space-y-1">
            <div className="h-1.5 w-2/3 rounded bg-text-muted/25" />
            <div className="h-1.5 w-1/3 rounded bg-text-muted/15" />
          </div>
        </div>

        <div aria-hidden="true" className="mt-2 space-y-1">
          <div className="h-1.5 w-full rounded bg-text-muted/12" />
          <div className="h-1.5 w-5/6 rounded bg-text-muted/12" />
        </div>

        <div className="mt-2.5 rounded border border-gold/70 bg-surface p-1">
          <div
            aria-hidden="true"
            className="flex aspect-[6/1] items-center justify-center rounded bg-gradient-to-r from-primary/20 via-gold/30 to-primary/15"
          >
            <span className="font-sans text-[9px] font-extrabold uppercase tracking-[0.22em] text-primary">
              Ваш банер
            </span>
          </div>
        </div>

        <div aria-hidden="true" className="mt-2 flex gap-1.5">
          <div className="h-6 flex-1 rounded bg-text-muted/10" />
          <div className="h-6 flex-1 rounded bg-text-muted/10" />
          <div className="h-6 flex-1 rounded bg-text-muted/10" />
        </div>
        <p className="mt-1.5 font-sans text-[9px] leading-tight text-text-muted">
          «Інші оголошення продавця та схожі товари»
        </p>
      </div>
      <figcaption className="mt-1.5 font-sans text-[10px] leading-snug text-text-muted">
        Місце банера на сторінці оголошення: між описом товару й блоком схожих
        пропозицій. На телефоні замість смуги показується окремий блок.
      </figcaption>
    </figure>
  )
}

export default function ProductBannerOrderPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { user } = useAuth()
  const quote = useBannerQuote()

  // Посилання з панелі або з прайса може назвати строк: /advertising/product-banner?days=15
  const daysParam = Math.max(0, Math.round(Number(params.get('days')) || 0))

  useEffect(() => {
    scrollToTop('auto')
  }, [])

  // Замовлення створене — покупець іде на його власну сторінку оплати. Ключ
  // доступу їде в адресі: у гостя немає акаунта, і саме він відкриває це
  // замовлення без повторного введення контакту.
  const handleCreated = useCallback(
    ({ order, token }) => {
      navigate(bannerPaymentPath(order.orderNumber, token))
    },
    [navigate],
  )

  const cheapest = quote.terms.length
    ? quote.terms.reduce((best, term) => (term.price < best.price ? term : best), quote.terms[0])
    : null

  return (
    <PageShell className="pb-10 pt-4 sm:pt-5">
      <PageHead
        kicker="Реклама"
        title="Тов-баннер на сторінках оголошень"
        lead="Смуга просто перед блоком «Інші оголошення продавця та схожі товари». Дві версії зображення — широка для компʼютера й окрема для телефона. Замовлення оформлюється без реєстрації."
        aside={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-buy/30 bg-buy/[0.07] px-2.5 py-1 font-sans text-[10px] font-bold uppercase tracking-[0.1em] text-buy">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-buy" />
              Без реєстрації
            </span>
            {cheapest ? (
              <span className="inline-flex items-center rounded-full border border-line bg-surface px-2.5 py-1 font-sans text-[10.5px] font-bold tabular-nums text-primary">
                від {moneyLabel(cheapest.price)}
              </span>
            ) : null}
          </>
        }
      />

      {/* Що саме купує покупець — одним поглядом і однією схемою. */}
      <section className="mt-3.5 rounded-xl border border-line bg-surface p-3.5 card-lit sm:p-4">
        <div className="grid gap-3.5 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
          <div className="min-w-0">
            <p className="font-sans text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              Що ви купуєте
            </p>
            <p className="mt-1.5 font-sans text-[12.5px] leading-relaxed text-text-muted">
              Постійне місце на сторінці кожного оголошення сайту: покупець бачить
              вашу пропозицію саме тоді, коли дочитав опис товару й обирає, у кого
              купити. Банер клікабельний повністю й веде за посиланням, яке ви
              вкажете в замовленні.
            </p>

            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-line pt-2.5 sm:grid-cols-4">
              <Spec label="Комп’ютер" value="1200 × 200 px" />
              <Spec label="Телефон" value="600 × 300 px" />
              <Spec label="Показ" value="сторінки оголошень" />
              <Spec label="Знімається" value="сам, у кінці строку" />
            </dl>

            <p className="mt-2.5 font-sans text-[11px] leading-snug text-text-muted">
              Показ починається з моменту, коли власник сайту підтвердить оплату, і
              триває рівно куплений строк. Неоплачене замовлення нічого не показує.
            </p>
          </div>

          <PlaceScheme />
        </div>
      </section>

      {quote.error ? (
        <div className="mt-3.5 rounded-xl border border-sold/30 bg-sold/[0.06] px-3.5 py-3">
          <p className="font-sans text-[12px] leading-relaxed text-sold">
            Не вдалося завантажити ціни: {quote.error}. Оформлення недоступне, доки
            прайс не завантажиться — щоб ви не замовили банер за вигаданою сумою.
          </p>
        </div>
      ) : null}

      <BannerOrderForm
        terms={quote.terms}
        loading={quote.loading}
        error={quote.error}
        onRetry={quote.reload}
        user={user}
        initialTermDays={daysParam}
        onCreated={handleCreated}
      />

      {/* Як проходить покупка — чотири кроки, без обіцянок поза кодом. */}
      <section className="mt-4 rounded-xl border border-line bg-surface p-3.5 card-lit sm:p-4">
        <h2 className="font-serif text-[13px] font-extrabold uppercase tracking-[0.09em] text-text">
          Як це працює
        </h2>
        <ol className="mt-2.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li key={step.title} className="min-w-0 border-t border-line pt-2">
              <span className="font-sans text-[10px] font-bold tabular-nums tracking-[0.2em] text-primary">
                {String(index + 1).padStart(2, '0')}
              </span>
              <p className="mt-1 font-sans text-[12px] font-bold leading-tight text-text">
                {step.title}
              </p>
              <p className="mt-1 font-sans text-[11px] leading-snug text-text-muted">
                {step.text}
              </p>
            </li>
          ))}
        </ol>
        <p className="mt-3 border-t border-line pt-2.5 font-sans text-[11px] leading-snug text-text-muted">
          Замовлення оформлене з акаунта?{' '}
          <Link
            to="/account?tab=bannerOrders"
            className="font-bold text-primary underline decoration-primary/30 underline-offset-2 transition-colors hover:text-primary/80"
          >
            Воно є в кабінеті
          </Link>{' '}
          — зі строком, сумою, статусом і датою завершення показу. Гість перевіряє
          стан за номером замовлення й телефоном або поштою.
        </p>
      </section>
    </PageShell>
  )
}
