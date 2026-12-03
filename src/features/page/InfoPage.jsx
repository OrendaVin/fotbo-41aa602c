import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import PageShell from '../../components/layout/PageShell.jsx'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import GoldRule from '../../components/ui/GoldRule.jsx'
import AdSlotMount from '../../components/ads/AdSlotMount.jsx'

// ── Довідкова сторінка (/info/:slug) ───────────────────────────────────────
// Одна сторінка для всіх довідкових текстів сайту: «Про платформу», «Правила
// користування», «Політика конфіденційності», «Угода користувача», «Контакти»,
// «Доставка та оплата», «Повернення та обмін», «Як купити», «Як продати».
//
// ЗМІСТ ЖИВЕ В БАЗІ. Тексти лежать у колекції `pages` (db.json) і редагуються
// власником у панелі («Сторінки сайту»), тому тут немає жодного вписаного
// абзацу: сторінка лише показує рядок, знайдений за `slug` з адреси.
//
// ЦЕ НЕ ГЛУХИЙ КУТ. Якщо слага в базі немає (власник перейменував сторінку або
// в адресі помилка), замість «404» відвідувач бачить усі довідкові сторінки
// одразу — тобто може піти далі, а не закрити вкладку.
//
// КОМПАКТНО. Один аркуш у колонці сайту `.page-col` (PageShell): рубрика,
// назва 20–24px, один рядок пояснення, волосяна лінія й текст 15px. На
// широкому екрані праворуч стоїть покажчик довідки (усі сторінки списком із
// підсвіченим поточним пунктом), на телефоні він іде під текстом. Жодного
// плакатного заголовка й жодної порожньої смуги — це сторінка документа.

// Порядок, у якому довідка читається як книга: спершу «як користуватись»,
// потім умови, наприкінці контакти. Сторінка, якої немає в списку (власник
// додав нову), стає в кінець, а не зникає.
const GUIDE_ORDER = [
  'about',
  'how-to-buy',
  'how-to-sell',
  'delivery',
  'returns',
  'rules',
  'privacy',
  'terms',
  'contacts',
]

const orderOf = (slug) => {
  const index = GUIDE_ORDER.indexOf(slug)
  return index === -1 ? GUIDE_ORDER.length + 100 : index
}

export default function InfoPage() {
  const { slug } = useParams()
  const { t } = useSiteTexts()
  const [pages, setPages] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    setLoading(true)
    list('pages')
      .then((data) => {
        if (!alive) return
        setPages(Array.isArray(data) ? data : [])
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug])

  const page = pages.find((item) => item.slug === slug)

  // Покажчик довідки: усі сторінки, у читабельному порядку.
  const guide = useMemo(
    () =>
      [...pages]
        .filter((item) => item && item.slug && item.title)
        .sort((a, b) => orderOf(a.slug) - orderOf(b.slug)),
    [pages]
  )

  // Абзаци розділені порожнім рядком у текстовому полі панелі.
  const paragraphs = (page?.body || '')
    .split(/\n\s*\n/)
    .map((text) => text.trim())
    .filter(Boolean)

  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  // ── Поки текст іде з бази ──
  if (loading) {
    return (
      <PageShell className="pt-4 pb-10 sm:pt-5">
        <div className="grid animate-pulse gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="ledger-panel p-4 sm:p-5">
            <div className="h-3 w-24 rounded bg-black/5" />
            <div className="mt-2 h-6 w-2/3 rounded bg-black/5" />
            <div className="mt-4 h-3 w-full rounded bg-black/5" />
            <div className="mt-2 h-3 w-full rounded bg-black/5" />
            <div className="mt-2 h-3 w-4/5 rounded bg-black/5" />
          </div>
          <div className="hidden h-40 rounded-xl border border-line bg-surface lg:block" />
        </div>
      </PageShell>
    )
  }

  // ── Сторінки немає: показуємо всю довідку, а не порожній екран ──
  if (!page) {
    return (
      <PageShell className="pt-4 pb-10 sm:pt-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
          <div className="ledger-panel p-4 sm:p-5">
            <div className="rule-gold">
              <Eyebrow tone="paper">{t('brand.name', 'Market')} · Довідка</Eyebrow>
              <h1 className="mt-1 font-serif text-xl font-extrabold leading-tight tracking-tight text-text sm:text-2xl">
                {t('page.notFoundTitle', 'Сторінку не знайдено')}
              </h1>
              <p className="mt-1.5 max-w-xl font-sans text-[12.5px] leading-snug text-text-muted">
                {t(
                  'page.notFoundText',
                  'Можливо, її перейменували або видалили. Уся довідка сайту — нижче.'
                )}
              </p>
            </div>

            <GoldRule className="mt-3" />

            {guide.length > 0 && (
              <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
                {guide.map((item) => (
                  <li key={item.id || item.slug} className="min-w-0">
                    <Link
                      to={`/info/${item.slug}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-line bg-bg px-3 py-2 font-sans text-[12.5px] leading-snug text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
                    >
                      <span className="min-w-0 break-words">{item.title}</span>
                      <span aria-hidden="true" className="text-text-muted">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                to="/"
                className="inline-flex h-10 items-center rounded-lg bg-primary px-4 font-sans text-[12.5px] font-bold text-white transition-colors duration-200 hover:brightness-110"
              >
                {t('page.backHome', 'На головну')}
              </Link>
              <Link
                to="/catalog"
                className="inline-flex h-10 items-center rounded-lg border border-line px-4 font-sans text-[12.5px] font-semibold text-text transition-colors duration-200 hover:border-primary/40 hover:text-primary"
              >
                {t('footer.catalog', 'Каталог')}
              </Link>
            </div>
          </div>

          <aside className="hidden lg:block" aria-hidden="true" />
        </div>
      </PageShell>
    )
  }

  return (
    <PageShell className="pt-4 pb-10 sm:pt-5">
      {/* Хлібні крихти — один рядок 11px, як рубрика на щільних сторінках. */}
      <nav
        aria-label="Навігаційний ланцюжок"
        className="mb-2.5 flex items-center gap-1.5 font-sans text-[11px] text-text-muted"
      >
        <Link to="/" className="transition-colors hover:text-primary">
          {t('breadcrumb.home', 'Головна')}
        </Link>
        <span aria-hidden="true" className="text-text-muted/40">/</span>
        <Link to="/info/about" className="transition-colors hover:text-primary">
          {t('footer.infoTitle', 'Інформація')}
        </Link>
        <span aria-hidden="true" className="text-text-muted/40">/</span>
        <span className="min-w-0 truncate text-text">{page.title}</span>
      </nav>

      {/* The place «Інформаційні сторінки — під шапкою» (registry key
          `content_top`): under the breadcrumb and the page's heading, above the
          document itself. Nothing paid for this page → the band is not drawn. */}
      <AdSlotMount slotKey="content_top" variant="inline" className="mb-4" />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] lg:items-start">
        {/* ── Аркуш документа ── */}
        <article className="ledger-panel min-w-0 p-4 sm:p-5">
          <div className="rule-gold">
            <Eyebrow tone="paper">{t('brand.name', 'Market')} · Довідка</Eyebrow>

            <h1 className="mt-1 font-serif text-xl font-extrabold leading-tight tracking-tight text-text sm:text-2xl">
              {page.title}
            </h1>

            {page.subtitle && (
              <p className="mt-1.5 max-w-xl font-sans text-[12.5px] leading-snug text-text-muted">
                {page.subtitle}
              </p>
            )}
          </div>

          <GoldRule className="mt-3" />

          <div className="mt-3 space-y-3">
            {paragraphs.length > 0 ? (
              paragraphs.map((text, index) => (
                <p
                  key={index}
                  className="max-w-2xl break-words font-sans text-[14px] leading-relaxed text-text sm:text-[15px]"
                >
                  {text}
                </p>
              ))
            ) : (
              <p className="font-sans text-[13px] text-text-muted">
                {t('page.emptyText', 'Опис цієї сторінки ще не додано')}
              </p>
            )}
          </div>

          {/* Одна дія в кінці аркуша — не блок на пів-екрана: питання й кнопка
              в одному рядку, на телефоні переносяться. */}
          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
            <div className="min-w-0 flex-1 basis-full sm:basis-0">
              <p className="font-sans text-[12.5px] font-semibold leading-snug text-text">
                {t('page.ctaTitle', 'Залишились питання?')}
              </p>
              <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-text-muted">
                {t('page.ctaText', 'Напишіть нам у Telegram — відповімо за хвилину')}
              </p>
            </div>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 font-sans text-[12.5px] font-bold text-white transition-colors duration-200 hover:brightness-110"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
              </svg>
              {t('header.telegram', 'Telegram')}
            </a>
          </div>
        </article>

        {/* ── Покажчик довідки ── */}
        <aside className="min-w-0 lg:sticky lg:top-20">
          <div className="ledger-panel p-3.5">
            <Eyebrow tone="paper">{t('footer.infoTitle', 'Інформація')}</Eyebrow>
            <ul className="mt-2 space-y-0.5">
              {guide.map((item) => {
                const current = item.slug === page.slug
                return (
                  <li key={item.id || item.slug} className="min-w-0">
                    <Link
                      to={`/info/${item.slug}`}
                      aria-current={current ? 'page' : undefined}
                      className={`flex items-start gap-2 rounded-lg px-2 py-1.5 font-sans text-[12.5px] leading-snug transition-colors duration-200 ${
                        current
                          ? 'bg-primary/10 font-bold text-primary'
                          : 'text-text-muted hover:bg-bg hover:text-primary'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${
                          current ? 'bg-gold' : 'bg-line'
                        }`}
                      />
                      <span className="min-w-0 break-words">{item.title}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="ledger-panel mt-3 p-3.5">
            <p className="font-sans text-[12.5px] font-semibold leading-snug text-text">
              {t('page.ctaTitle', 'Залишились питання?')}
            </p>
            <p className="mt-0.5 font-sans text-[11.5px] leading-snug text-text-muted">
              {t('footer.telegramHandle', '@Box_Pallet')}
            </p>
            <a
              href={telegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 font-sans text-[12px] font-semibold text-primary transition-colors duration-200 hover:border-primary/40"
            >
              {t('header.telegram', 'Наш Telegram')}
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </aside>
      </div>

      {/* The closing place of informational pages (registry key
          `content_bottom`) — the last band of the document, above the footer. */}
      <AdSlotMount slotKey="content_bottom" variant="inline" className="mt-4" />
    </PageShell>
  )
}
