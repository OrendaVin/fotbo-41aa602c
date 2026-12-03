import { Link } from 'react-router-dom'
import Container from '../../components/ui/Container.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { postListingPath } from '../../lib/listingEntry.js'
import SectionHead from './SectionHead.jsx'
import Reveal from './Reveal.jsx'

// ── «Як працює MARKET?» — чотири кроки на обсидіані ────────────────────────
// Смуга, що ділить сторінку навпіл: до неї — «що тут є», після неї — «покажіть
// усе». Вона відповідає на одне питання новачка: що мені зробити, щоб цим
// скористатися. Чотири кроки, по одному рядку на кожен.
//
// КОЖЕН КРОК — ПРАВДА ПРО САЙТ, А НЕ ОБІЦЯНКА:
//   • «перші дві публікації безкоштовні» — це реальний ліміт публікацій, який
//     тримає сервер (src/lib/listingQuota). Крок не вигадує цифру, а повторює
//     те, що людина побачить у формі;
//   • «розмістіть оголошення» веде тими самими дверима, що й кнопка в шапці
//     (`postListingPath`) — гість на вхід, магазин у форму, заявка в очікування;
//   • «пишіть у чаті майданчика» — це той самий чат, що в кабінеті й шапці.
//
// КОМПАКТНІСТЬ. На телефоні кроки стоять двома колонками (двічі по два), від
// `md` — одним рядком із чотирьох. Клітинки розділені волосяною лінією, а не
// проміжками: смуга коштує ~150px на телефоні й ~120px на екрані, тому
// категорії та оголошення лишаються поруч.
//
// ТЕКСТИ РЕДАГУЮТЬСЯ: назва, підзаголовок, кожен крок і кнопка — ключі
// siteTexts (адмінка → «Тексти сайту»), тому власник переписує їх без
// програміста. Кількість кроків приходить із блоку головної (`homepageBlocks`),
// тому «4» ніде не зашите в розмітку.

const STEPS = [
  {
    number: '01',
    icon: 'userPlus',
    titleKey: 'home.how.step1.title',
    title: 'Зареєструйтесь',
    textKey: 'home.how.step1.text',
    text: 'Один акаунт для покупок і продажів. Перші дві публікації — безкоштовні.',
  },
  {
    number: '02',
    icon: 'search',
    titleKey: 'home.how.step2.title',
    title: 'Знайдіть або подайте',
    textKey: 'home.how.step2.text',
    text: 'Шукайте за словом, розділом чи містом — або розмістіть своє оголошення за кілька хвилин.',
  },
  {
    number: '03',
    icon: 'chat',
    titleKey: 'home.how.step3.title',
    title: 'Зв’яжіться напряму',
    textKey: 'home.how.step3.text',
    text: 'Пишіть продавцю в чаті майданчика — без посередників і сторонніх месенджерів.',
  },
  {
    number: '04',
    icon: 'check',
    titleKey: 'home.how.step4.title',
    title: 'Домовтеся про умови',
    textKey: 'home.how.step4.text',
    text: 'Обговоріть ціну, доставку та оплату — і завершуйте угоду напряму.',
  },
]

// Один набір штрихових іконок, як у шапці й швидких діях: 24×24, товщина 1.7,
// без заливок — чотири кроки читаються як одна родина.
function StepIcon({ name }) {
  const paths = {
    userPlus: [
      'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2',
      'M9.5 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
      'M19 8.5v5',
      'M16.5 11h5',
    ],
    search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-3.6-3.6'],
    chat: ['M21 12a8 8 0 0 1-8 8H8l-4 3v-5.5A8 8 0 0 1 13 4a8 8 0 0 1 8 8z'],
    check: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 12.2l2.6 2.6L16 9.4'],
  }

  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {(paths[name] || paths.check).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

export default function HowItWorks({ block = null, limit = 0, title = '', className = '' }) {
  const { t } = useSiteTexts()
  const { user, seller } = useAuth()

  // How many cells to draw: the caller's prop, then the number saved in the
  // panel, then all four. Never more than the data holds.
  const wanted = Number(limit) || Number(block?.itemsLimit) || STEPS.length
  const steps = STEPS.slice(0, Math.min(Math.max(1, wanted), STEPS.length))

  // The heading: a per-block override from the panel wins over the site text.
  const heading = title || block?.title || t('home.how.title', 'Як працює MARKET?')

  return (
    <section
      id="how"
      aria-labelledby="how-title"
      className={`scroll-mt-[7rem] border-y border-line-dark bg-dark text-white md:scroll-mt-20 ${className}`}
    >
      <Container className="py-4 sm:py-5 lg:py-6">
        <SectionHead
          kicker={t('home.how.kicker', 'Як це працює')}
          title={<span id="how-title">{heading}</span>}
          subtitle={t(
            'home.how.subtitle',
            'Чотири кроки від першого візиту до угоди — без посередників і зайвих дзвінків.'
          )}
          tone="dark"
          action={
            <Link
              to={postListingPath({ user, seller })}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-gold/45 px-3 py-1.5 font-sans text-[11.5px] font-bold text-gold transition-colors duration-200 hover:border-gold hover:text-champagne active:scale-[0.98]"
            >
              {t('home.how.cta', 'Подати оголошення')}
              <span aria-hidden="true">→</span>
            </Link>
          }
        />

        <Reveal>
          <ol className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line-dark bg-line-dark md:grid-cols-4">
            {steps.map((step) => (
              <li key={step.number} className="min-w-0 bg-graphite px-3 py-3 sm:px-3.5">
                <div className="flex items-center justify-between gap-2">
                  <b className="font-sans text-[11px] font-bold tracking-[0.1em] text-gold tabular-nums">
                    {step.number}
                  </b>
                  <span className="text-gold/55" aria-hidden="true">
                    <StepIcon name={step.icon} />
                  </span>
                </div>
                <h3 className="mt-1.5 font-sans text-[13px] font-bold leading-snug text-white">
                  {t(step.titleKey, step.title)}
                </h3>
                <p className="mt-1 font-sans text-[11.5px] leading-snug text-pewter">
                  {t(step.textKey, step.text)}
                </p>
              </li>
            ))}
          </ol>

          {/* Одна тиха примітка під кроками: куди йти, якщо щось незрозуміло.
              Обидві адреси — справжні сторінки сайту. */}
          <p className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-sans text-[11.5px] text-pewter">
            <span>
              {t('home.how.note', 'Публікації понад безкоштовний ліміт — за тарифом.')}
            </span>
            <Link
              to="/tariffs"
              className="font-semibold text-gold transition-colors duration-200 hover:text-champagne"
            >
              {t('home.how.tariffs', 'Тарифи та просування')}
            </Link>
            <Link
              to="/faq"
              className="transition-colors duration-200 hover:text-white"
            >
              {t('home.how.faq', 'Часті питання')}
            </Link>
          </p>
        </Reveal>
      </Container>
    </section>
  )
}
