import { useSiteTexts } from '../../store/siteTexts.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'

// The quiet informational block that closes the catalog: what the boxes and
// pallets actually are, how delivery and payment work, and a direct line to
// Telegram for anyone who did not find the right position in the grid.
// Every sentence here is an editable site text (admin → «Тексти сайту» →
// розділ «Каталог»).
export default function CatalogInfo() {
  const { t } = useSiteTexts()

  const facts = [
    t('catalog.info.fact1', 'Кожна одиниця перевірена перед відправкою'),
    t('catalog.info.fact2', 'Доставка по Україні за 2–5 робочих днів'),
    t('catalog.info.fact6', 'Від 2 палет — доставка безкоштовна'),
    t('catalog.info.fact7', 'Від 10 одиниць — оптова ціна'),
    t('catalog.info.fact5', 'Повернення протягом 14 днів'),
  ].filter(Boolean)

  const paragraphs = [
    t(
      'catalog.info.p1',
      'Ми постачаємо збірні бокси та оптові палети електроніки напряму зі складів у США, Німеччині, Чехії та Франції. Кожну партію перевіряємо перед відправкою: звіряємо комплектацію, тестуємо техніку та відбраковуємо пошкоджені позиції, перш ніж товар потрапить до каталогу.'
    ),
    t(
      'catalog.info.p2',
      'Бокси збираємо під запит — від компактного набору з навушниками й годинниками до палети на 80–120 одиниць для магазину. Комплектацію узгоджуємо заздалегідь, щоб ви отримали саме той набір, який потрібен вашому магазину.'
    ),
    t(
      'catalog.info.p3',
      'Якщо потрібної позиції немає в наявності — напишіть нам, ми підберемо схожий варіант або привеземо під замовлення з наступною партією.'
    ),
  ].filter(Boolean)

  return (
    <section className="rounded-xl border border-line bg-surface p-3.5 sm:p-5">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-6">
        <div>
          <Eyebrow>
            {t('catalog.info.badge', 'Про каталог')}
          </Eyebrow>
          <h2 className="mt-1.5 font-serif text-base font-extrabold leading-tight text-text sm:text-lg">
            {t(
              'catalog.info.title',
              'Бокси та палети електроніки з перевірених складів'
            )}
          </h2>

          <div className="mt-2 space-y-1.5 font-sans text-[12.5px] leading-snug text-text-muted">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-line bg-bg/60 p-3 sm:p-3.5">
          <Eyebrow tone="paper-muted">
            {t('catalog.info.factsTitle', 'Коротко про умови')}
          </Eyebrow>
          <ul className="mt-2 space-y-1.5">
            {facts.map((fact) => (
              <li key={fact} className="flex items-start gap-2 font-sans text-[12px] leading-snug text-text">
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="mt-0.5 flex-shrink-0 text-buy"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {fact}
              </li>
            ))}
          </ul>

          <a
            href={t('site.telegramUrl', 'https://t.me/Box_Pallet')}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 font-sans text-[11.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.99]"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
            </svg>
            {t('catalog.info.cta', 'Підібрати бокс у Telegram')}
          </a>
        </div>
      </div>
    </section>
  )
}
