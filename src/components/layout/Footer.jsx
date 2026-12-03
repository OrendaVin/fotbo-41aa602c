import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { list } from '../../services/api.js'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { postListingPath } from '../../lib/listingEntry.js'
import { resolveFooterColumns } from '../../data/footerLinks.js'
import BrandLogo from '../ui/BrandLogo.jsx'
import VisitorCounter from '../ui/VisitorCounter.jsx'
import Eyebrow from '../ui/Eyebrow.jsx'
import GoldRule from '../ui/GoldRule.jsx'

// ── Підвал: три довідкові колонки, контакти й копірайт ─────────────────────
// Підвал — це не «ще кілька посилань», а мапа сайту для того, хто вже
// догортав сторінку донизу. Тому він поділений за тим, ЩО людина шукає, а не
// за тим, як зручно верстати:
//
//   ІНФОРМАЦІЯ   про платформу, контакти й три правові сторінки;
//   КОРИСТУВАЧАМ як подати оголошення, як купити, як продати, доставка,
//                повернення, тарифи й реклама;
//   РОЗДІЛИ      каталог, магазини, робота, статті, питання.
//
// САМІ ПОСИЛАННЯ — ДАНІ, НЕ РОЗМІТКА. Типові значення живуть у
// `src/data/footerLinks.js`, а рядки колекції `footerLinks` (db.json) їх
// перекривають: власник перейменовує пункт, міняє порядок, вимикає його або
// додає свій — без розробника. Поки рядків немає, підвал виглядає точно так,
// як описано в коді: порожня колекція не робить його порожнім.
//
// КОЖНА АДРЕСА ІСНУЄ. Правові сторінки лежать у колекції `pages` і
// відкриваються через /info/:slug, «Реклама на MARKET» веде до таблиці послуг
// просування на /tariffs, «Як розмістити оголошення» йде тими самими дверима,
// що й кнопка в шапці (src/lib/listingEntry.js).
//
// ПЕРЕМИКАЧІ ВЛАСНИКА. Якщо в панелі вимкнено магазини продавців або акаунти,
// відповідні пункти зникають: посилання на зачинені двері гірше за його
// відсутність. Це вирішує `resolveFooterColumns`, а не розмітка.
//
// КОМПАКТНІСТЬ. Бренд із контактами займає одну колонку на екрані й повну
// ширину на телефоні; три довідкові колонки стоять по дві на телефоні й по
// одній від `md`. Нічого не розтягується на всю ширину вікна — підвал сидить у
// тій самій колонці `.page-col`, що шапка й усі секції.

export default function Footer() {
  const { t } = useSiteTexts()
  const { user, seller } = useAuth()
  const { sellerFeaturesEnabled, accountsEnabled } = useAuthSettings()

  // Рядки власника з колекції `footerLinks`. Помилка читання нічого не ламає:
  // підвал показує типові пункти, а не порожню колонку.
  const [overrides, setOverrides] = useState([])

  useEffect(() => {
    let alive = true
    list('footerLinks')
      .then((data) => {
        if (alive && Array.isArray(data)) setOverrides(data)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  // Один редагований Telegram-адрес веде і іконку, і кнопку в контактах.
  const telegramUrl = t('site.telegramUrl', 'https://t.me/Box_Pallet')

  // Контакти власника — з «Текстів сайту» в панелі. Порожній ключ не лишає
  // порожнього рядка: блок просто коротший.
  const phone = t('footer.phone', '')
  const email = t('footer.email', '')
  const hours = t('footer.hours', '')
  const address = t('footer.address', '')
  const telHref = phone ? `tel:${phone.replace(/[^\d+]/g, '')}` : ''
  const mapHref = address
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
    : ''

  const contactRows = [
    phone && { key: 'phone', label: 'Телефон', value: phone, href: telHref, mono: true },
    email && { key: 'email', label: 'Пошта', value: email, href: `mailto:${email}` },
    hours && { key: 'hours', label: 'Графік роботи', value: hours },
    address && { key: 'address', label: 'Адреса', value: address, href: mapHref, external: true },
  ].filter(Boolean)

  // ── Три довідкові колонки (дані + накладка власника + перемикачі) ─────────
  const postHref = postListingPath({ user, seller })

  const columns = useMemo(
    () =>
      resolveFooterColumns({
        overrides,
        t,
        available: { accounts: accountsEnabled, seller: sellerFeaturesEnabled },
        postHref,
      }),
    // t змінюється разом із «Текстами сайту», тому підписи оновлюються одразу
    // після збереження в панелі — без перезавантаження вкладки.
    [overrides, t, accountsEnabled, sellerFeaturesEnabled, postHref]
  )

  return (
    <footer className="bg-dark text-white">
      {/* Золота волосяна лінія, що закриває сторінку — та сама, що відкриває
          шапку: два чорні бари читаються як обкладинки одного документа. */}
      <div className="h-[2px] bg-gradient-to-r from-transparent via-gold/60 to-transparent" />

      <div className="page-col py-7 sm:py-8">
        <div className="grid grid-cols-2 gap-x-5 gap-y-6 md:grid-cols-[1.35fr_1fr_1fr_1fr] md:gap-x-7">
          {/* ── Бренд, опис і контакти ── */}
          <div className="col-span-2 min-w-0 md:col-span-1">
            <Link to="/" aria-label={t('brand.name', 'Market')} className="inline-block">
              <BrandLogo variant="dark" size="lg" />
            </Link>
            <p className="mt-2.5 max-w-[24rem] font-sans text-[12px] leading-relaxed text-white/60">
              {t(
                'footer.platformDescription',
                'MARKET — маркетплейс для покупок, продажу, обміну та оренди: оголошення, магазини продавців, чат і зрозумілі тарифи в одному місці.'
              )}
            </p>

            {contactRows.length > 0 && (
              <ul className="mt-3.5 space-y-1.5">
                {contactRows.map((row) => {
                  const valueClass = `block break-words font-sans text-[12.5px] leading-snug text-white/75${
                    row.mono ? ' tabular-nums' : ''
                  }`
                  return (
                    <li key={row.key} className="min-w-0">
                      <span className="block font-sans text-[10px] font-bold uppercase tracking-[0.14em] text-white/45">
                        {row.label}
                      </span>
                      {row.href ? (
                        <a
                          href={row.href}
                          {...(row.external
                            ? { target: '_blank', rel: 'noopener noreferrer' }
                            : {})}
                          className={`${valueClass} transition-colors duration-200 hover:text-gold`}
                        >
                          {row.value}
                        </a>
                      ) : (
                        <span className={valueClass}>{row.value}</span>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}

            {/* Соцмережі: одна реальна адреса — Telegram власника. */}
            <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-2">
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 transition-colors duration-200 hover:border-gold/50 hover:text-gold"
                aria-label={t('footer.telegramHandle', '@Box_Pallet')}
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="text-white/70 transition-colors group-hover:text-gold"
                  aria-hidden="true"
                >
                  <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
                </svg>
                <span className="font-sans text-[11.5px] font-semibold text-white/75 transition-colors group-hover:text-gold">
                  {t('footer.telegramHandle', '@Box_Pallet')}
                </span>
              </a>
              <Link
                to="/info/contacts"
                className="inline-flex h-9 items-center font-sans text-[11.5px] font-semibold text-gold transition-colors duration-200 hover:text-champagne"
              >
                {t('footer.allContacts', 'Усі контакти')} <span aria-hidden="true" className="ml-1">→</span>
              </Link>
            </div>
          </div>

          {/* ── Три довідкові колонки ── */}
          {columns.map((col) => (
            <div
              key={col.key}
              className={`min-w-0 ${col.key === 'sections' ? 'col-span-2 md:col-span-1' : ''}`}
            >
              <Eyebrow
                as="h4"
                tone="dark"
                className="mb-2 w-full border-b border-line-dark pb-1.5"
              >
                {col.title}
              </Eyebrow>
              {/* На телефоні остання колонка займає обидві — інакше вона
                  лишалась би сама в половині рядка й читалась як помилка
                  верстки; її пункти течуть у дві вузькі колонки. */}
              <ul
                className={`gap-x-5 md:columns-1 ${
                  col.key === 'sections' ? 'columns-2 md:columns-1' : ''
                }`}
              >
                {col.links.map((link) => (
                  <li key={`${col.key}-${link.key}`} className="mb-1 min-w-0 break-inside-avoid">
                    {/* Внутрішня адреса — <Link> (без перезавантаження), зовнішня
                        і mailto/tel — звичайне посилання. */}
                    {link.href.startsWith('/') ? (
                      <Link
                        to={link.href}
                        className="block break-words font-sans text-[12.5px] leading-snug text-white/60 transition-colors duration-200 hover:text-gold"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        {...(link.href.startsWith('http')
                          ? { target: '_blank', rel: 'noopener noreferrer' }
                          : {})}
                        className="block break-words font-sans text-[12.5px] leading-snug text-white/60 transition-colors duration-200 hover:text-gold"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Нижня смуга: волосяна лінія із золотим зубцем відділяє колонки від
            копірайту — так само, як між блоками кожної щільної сторінки. */}
        <GoldRule tone="dark" accentClassName="w-10" className="mt-5" />
        <div className="mt-3 flex flex-col items-center justify-between gap-2 text-center font-sans text-[11px] text-white/55 sm:flex-row sm:gap-4 sm:text-left">
          <p className="min-w-0">
            © {new Date().getFullYear()} {t('brand.name', 'Market')}.{' '}
            {t('footer.copyright', 'Всі права захищені.')}
          </p>
          <VisitorCounter label={t('footer.visitorsToday', 'Сьогодні на сайті')} />
          <p className="min-w-0">{t('footer.made', 'Зроблено з ❤️ в Україні')}</p>
        </div>
      </div>
    </footer>
  )
}
