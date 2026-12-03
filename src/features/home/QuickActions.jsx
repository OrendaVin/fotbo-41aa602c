import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import Container from '../../components/ui/Container.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { LISTING_COMPOSER_PATH, postListingPath } from '../../lib/listingEntry.js'
import { QUICK_ACTIONS, composerPathFor } from '../../data/quickActions.js'
import Reveal from './Reveal.jsx'

// ── Швидкі дії: одна темна смуга між категоріями й оголошеннями ─────────────
//
// Market — не лише «продам своє»: той самий кабінет приймає і «куплю», і «здам
// в оренду», і «обміняю», і «віддам безкоштовно», а розділ «Робота» живе
// окремо. Ця смуга збирає шість таких входів в одному місці, щоб людина не
// шукала форму навмання.
//
// КОЖЕН ПУНКТ — СПРАВЖНІ ДВЕРІ, а не декілька пікселів декору:
//   • «Продати», «Обміняти», «Віддати безкоштовно» відкривають форму подачі з
//     уже вибраним типом оголошення (`?collection=…&deal=…` читає панель
//     оголошень кабінету — SellerProductsPage → SellerProductForm);
//   • «Здати в оренду» відкриває ту саму форму на «Нерухомості» з типом
//     «Оренда» — єдиний розділ, де такий тип існує;
//   • «Купити» веде в каталог, «Знайти роботу» — у розділ вакансій.
//
// ХТО ЩЕ НЕ МАЄ КРАМНИЦІ. Форма живе в кабінеті продавця, тому адресу добирає
// та сама функція, що й для кнопки «Подати оголошення» у шапці та банері
// (src/lib/listingEntry.js): гість іде на вхід, заявка — на сторінку очікування.
// Коли двері ведуть саме у форму, до них додаються параметри вибраного типу —
// тобто три кнопки на одному екрані ніколи не ведуть у різні місця.
//
// ЗВІДКИ ПУНКТИ. Порядок і набір задає власник у панелі («Головна сторінка» →
// блок «Швидкі дії»): сторінка віддає `quickActions` з того самого блока. Без
// фіду смуга бере вбудований список із src/data/quickActions.js, тому вона
// ніколи не порожня.
//
// КОМПАКТНІСТЬ. На телефоні — дві колонки по три пункти (жодної горизонтальної
// прокрутки й жодного обрізаного слова), на планшеті три, від `lg` — один рядок
// праворуч від підпису. Смуга коштує ~110px на телефоні й ~70px на екрані, тому
// оголошення лишаються на першому екрані.

// Один набір штрихових іконок у стилі шапки: 24×24, товщина 1.7, без заливок —
// тому всі шість пунктів читаються як одна родина.
const QUICK_GLYPHS = {
  tag: ['M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z', 'M7.6 7.6h.01'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-3.6-3.6'],
  house: ['M4 10.6 12 3.4l8 7.2', 'M6 10v9.6h12V10', 'M10 19.6v-5.2h4v5.2'],
  swap: ['M4 8h13l-3.2-3.2', 'M20 16H7l3.2 3.2'],
  gift: [
    'M3.4 8.4h17.2v3.2H3.4z',
    'M5 11.6v8.4h14v-8.4',
    'M12 8.4v11.6',
    'M12 8.4S10.6 4.2 8.4 4.2a2.2 2.2 0 0 0 0 4.2H12z',
    'M12 8.4s1.4-4.2 3.6-4.2a2.2 2.2 0 0 1 0 4.2H12z',
  ],
  briefcase: ['M3.2 8h17.6v11.4H3.2z', 'M9 8V6.2a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V8', 'M3.2 13h17.6'],
}

function QuickIcon({ name, size = 14 }) {
  const paths = QUICK_GLYPHS[name] || QUICK_GLYPHS.tag

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

/**
 * Куди веде пункт: готова сторінка (`/catalog`, `/jobs`) або форма подачі з уже
 * вибраним типом оголошення — через ті двері, які існують для цього відвідувача.
 */
function hrefFor(action, session) {
  if (action.to) return action.to

  const ready = String(action.href || '')
  const toComposer = !ready || ready.startsWith(LISTING_COMPOSER_PATH)
  if (!toComposer) return ready

  const door = postListingPath(session)
  if (door !== LISTING_COMPOSER_PATH) return door
  return ready || composerPathFor(action)
}

const CHIP =
  'group flex h-full min-h-10 items-center gap-2 rounded-lg border border-line-dark bg-graphite px-2 py-1.5 transition-all duration-200 hover:border-gold/55 hover:bg-graphite/55 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold/70 sm:px-2.5'

export default function QuickActions({ actions = null, title = '', className = '' }) {
  const { t } = useSiteTexts()
  const { user, seller } = useAuth()

  const items = useMemo(() => {
    const source = Array.isArray(actions) && actions.length ? actions : QUICK_ACTIONS
    return source
      .filter((action) => action && action.slug)
      .map((action) => ({
        slug: action.slug,
        label: action.label || action.slug,
        hint: action.hint || '',
        icon: action.icon || 'tag',
        href: hrefFor(action, { user, seller }),
        external: Boolean(action.external),
      }))
  }, [actions, user, seller])

  if (!items.length) return null

  return (
    <section
      aria-label={title || t('home.quick.kicker', 'Швидкі дії')}
      className={`border-b border-line-dark bg-dark text-white ${className}`}
    >
      <Container className="py-2.5 sm:py-3">
        <Reveal className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          {/* Підпис смуги — один рядок на екрані, два на телефоні. Пояснення
              лишається від `sm`: на телефоні воно коштувало двох рядків висоти,
              а смугу читають і без нього — шість підписаних кнопок говорять самі. */}
          <div className="min-w-0 lg:max-w-[17rem]">
            <Eyebrow tone="dark" rule>
              {title || t('home.quick.kicker', 'Швидкі дії')}
            </Eyebrow>
            <p className="mt-1 hidden font-sans text-[11.5px] leading-snug text-pewter sm:block">
              {t(
                'home.quick.lead',
                'Оберіть, що робите — форма відкриється з готовим типом оголошення.'
              )}
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-1.5 min-[430px]:grid-cols-3 sm:gap-2 lg:flex lg:flex-wrap lg:justify-end">
            {items.map((action) => {
              const label = t(`home.quick.${action.slug}`, action.label)
              const hint = t(`home.quick.${action.slug}.hint`, action.hint)
              const inner = (
                <>
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-gold/25 text-gold transition-colors duration-200 group-hover:border-gold/50 group-hover:text-champagne">
                    <QuickIcon name={action.icon} />
                  </span>
                  <span className="min-w-0 font-sans text-[11.5px] font-bold leading-tight text-white transition-colors duration-200 group-hover:text-champagne sm:text-xs">
                    {label}
                  </span>
                </>
              )

              return (
                <li key={action.slug} className="min-w-0">
                  {action.external ? (
                    <a
                      href={action.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={CHIP}
                      title={hint}
                    >
                      {inner}
                    </a>
                  ) : (
                    <Link to={action.href} className={CHIP} title={hint}>
                      {inner}
                    </Link>
                  )}
                </li>
              )
            })}
          </ul>
        </Reveal>
      </Container>
    </section>
  )
}
