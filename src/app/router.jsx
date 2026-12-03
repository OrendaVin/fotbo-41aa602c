import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Layout from '../components/layout/Layout.jsx'
import HomePage from '../features/home/HomePage.jsx'
import CatalogPage from '../features/catalog/CatalogPage.jsx'
import ProductDetailPage from '../features/product/ProductDetailPage.jsx'
import InfoPage from '../features/page/InfoPage.jsx'
import NotFoundPage from '../features/page/NotFoundPage.jsx'
import ArticlePage from '../features/articles/ArticlePage.jsx'
import ArticlesPage from '../features/articles/ArticlesPage.jsx'
import LoginPage from '../features/auth/LoginPage.jsx'
import RegisterPage from '../features/auth/RegisterPage.jsx'
import AccountPage from '../features/account/AccountPage.jsx'
import AccountPaymentsPage from '../features/account/AccountPaymentsPage.jsx'
import AccountHistoryPage from '../features/account/AccountHistoryPage.jsx'
import AccountTabRedirect from '../features/account/AccountTabRedirect.jsx'
import CartPage from '../features/cart/CartPage.jsx'
import FavoritesPage from '../features/favorites/FavoritesPage.jsx'
import CheckoutPage from '../features/checkout/CheckoutPage.jsx'
import PaymentPage from '../features/payment/PaymentPage.jsx'
import ServiceCheckoutPage from '../features/payment/ServiceCheckoutPage.jsx'
import TariffInvoicePage from '../features/payment/TariffInvoicePage.jsx'
import FaqPage from '../features/faq/FaqPage.jsx'
import SellersPage from '../features/sellers/SellersPage.jsx'
import SellerProfilePage from '../features/sellers/SellerProfilePage.jsx'
import SellerRegisterPage from '../features/seller/SellerRegisterPage.jsx'
import SellerPendingPage from '../features/seller/SellerPendingPage.jsx'
import ChatPage from '../features/chat/ChatPage.jsx'
import JobsPage from '../features/jobs/JobsPage.jsx'
import JobDetailPage from '../features/jobs/JobDetailPage.jsx'
import TariffsPage from '../features/tariffs/TariffsPage.jsx'
import ProductBannerOrderPage from '../features/advertising/ProductBannerOrderPage.jsx'
import ProductBannerPayPage from '../features/advertising/ProductBannerPayPage.jsx'
import BannerOrderStatusPage from '../features/advertising/BannerOrderStatusPage.jsx'
import { AccountsGate } from '../components/ui/AccountsOffNotice.jsx'
import SellerCabinetRedirect from '../features/seller/SellerCabinetRedirect.jsx'
import { CATALOG_SECTIONS } from '../features/catalog/catalogSections.js'
import { registerSiteRoutes } from '../lib/sitePages.js'
import { blockRoutes } from './blocks.jsx'

// ── «Двері», які власник може зачинити ─────────────────────────────────────
// The gate reads the switches from the admin panel («Доступ і реєстрація») and
// renders a calm notice instead of a broken or empty page when they are off.
// The admin panel itself is never gated — it lives outside this router.
const gated = (element, feature, notice) => (
  <AccountsGate feature={feature} {...notice}>
    {element}
  </AccountsGate>
)

// One notice per closed door, written once. The wording of each is part of the
// site's copy: a visitor reads why the page is closed and what still works.
const ACCOUNT_OFF = {
  title: 'Особистий кабінет вимкнено',
  text: 'Власник магазину тимчасово вимкнув акаунти покупців. Каталог, кошик і оформлення замовлення працюють як звичайно — купувати можна без реєстрації.',
  icon: 'user',
}
const SERVICE_OFF = {
  title: 'Оплата послуги недоступна',
  text: 'Власник магазину тимчасово вимкнув акаунти покупців — а просування об’явлення прив’язується до акаунта. Каталог і замовлення працюють як звичайно.',
  icon: 'lock',
}
const TARIFF_OFF = {
  title: 'Оплата тарифу недоступна',
  text: 'Власник магазину тимчасово вимкнув акаунти покупців — а тариф прив’язується до акаунта. Каталог і замовлення працюють як звичайно.',
  icon: 'lock',
}
const SELLERS_OFF = {
  title: 'Магазини продавців вимкнено',
  text: 'Власник магазину тимчасово вимкнув маркетплейс: каталог магазинів, рейтинги та відгуки недоступні. Каталог товарів працює як звичайно.',
  icon: 'store',
}
const SELLER_REGISTER_OFF = {
  title: 'Реєстрацію продавців вимкнено',
  text: 'Власник магазину тимчасово не приймає нові магазини. Каталог товарів працює як звичайно.',
  icon: 'store',
}
const SELLER_CABINET_OFF = {
  title: 'Кабінет продавця вимкнено',
  text: 'Власник магазину тимчасово вимкнув маркетплейс. Каталог товарів працює як звичайно.',
  icon: 'store',
}
const SHOP_OFF = {
  title: 'Сторінку магазину вимкнено',
  text: 'Власник магазину тимчасово вимкнув маркетплейс: сторінки магазинів, рейтинги та відгуки недоступні.',
  icon: 'store',
}
const CHAT_OFF = {
  title: 'Чат вимкнено',
  text: 'Власник магазину тимчасово вимкнув переписку між покупцями та продавцями. Каталог і замовлення працюють як звичайно.',
  icon: 'chat',
}

// ── ПУБЛІЧНІ СТОРІНКИ САЙТУ — один список, два читачі ─────────────────────
//
// This array is the ONLY place a public address is written down twice. The
// Router below maps over it to build the routes, and the admin panel
// («Банерна реклама» → «Місця розміщення») reads the very same array through
// src/lib/sitePages.js to know which pages the site really has. A new public
// page therefore appears in the panel the moment it appears on the site —
// nobody types it a second time in the admin.
//
// SHAPE
//   path     the route exactly as React Router reads it ('/box/:slug')
//   element  what the route renders. Layout supplies header, <main> and footer,
//            so a page renders only its own sections.
//   page     what the admin panel needs to know, all of it optional:
//              type      'home' | 'catalog' | 'category' | 'subcategory' |
//                        'search' | 'listing' | 'seller' | 'shop' |
//                        'content' | 'jobs' | 'service' — the labels live in
//                        PAGE_TYPES (src/lib/sitePages.js)
//              name      the human name shown in the panel; omitted → derived
//                        from the address, so an undescribed route still lands
//                        in the list instead of disappearing
//              adEnabled may a banner stand on this page; omitted → follows the
//                        type ('service' pages never sell advertising)
//              note      one honest sentence, only where the page needs one
//              search    true → this page IS the site's search result view, and
//                        the panel lists it as a page of its own
//
// NOTHING HERE INVENTED: every address below is a route the site already
// answers. The catalog's sections come from catalogSections.js, so adding a
// section there adds both the product route and its page in the panel.
export const SITE_PAGES = [
  {
    path: '/',
    element: <HomePage />,
    page: { type: 'home', name: 'Головна сторінка' },
  },
  {
    // THE ADDRESS IS THE STATE on this site: the header's search form, the
    // category tiles and the city picker all write query keys here, so the
    // catalog IS the site's search-result view — hence `search: true`, which
    // asks the panel to list «Результати пошуку» as a page too.
    path: '/catalog',
    element: <CatalogPage />,
    page: { type: 'catalog', name: 'Каталог', search: true },
  },
  // Сторінка одного оголошення — свій сегмент адреси для кожного розділу
  // (`/box/:slug`, `/pallet/:slug`, `/electronics/:slug` …). Один розділ у
  // catalogSections.js — одна адреса тут і одна сторінка в панелі.
  ...CATALOG_SECTIONS.map((section) => ({
    path: `${section.basePath}/:slug`,
    element: <ProductDetailPage />,
    page: { type: 'listing', name: `Оголошення — ${section.label}` },
  })),
  // Info pages — content edited in the admin panel ("Сторінки сайту")
  {
    path: '/info/:slug',
    element: <InfoPage />,
    page: { type: 'content', name: 'Інформаційна сторінка' },
  },
  // Articles published per catalog section (Бокси / Палети)
  { path: '/articles', element: <ArticlesPage />, page: { type: 'content', name: 'Статті' } },
  { path: '/articles/:id', element: <ArticlePage />, page: { type: 'content', name: 'Стаття' } },
  // FAQ — questions edited in the admin panel («Часті питання»)
  { path: '/faq', element: <FaqPage />, page: { type: 'content', name: 'Часті питання' } },
  {
    // Legacy route — the home page featured section still links through it.
    // It opens the same screen as the section route, so a banner here would be
    // the same banner twice: the panel marks it «не для реклами».
    path: '/product/:slug',
    element: <ProductDetailPage />,
    page: {
      type: 'listing',
      name: 'Оголошення — стара адреса',
      adEnabled: false,
      note: 'Застаріла адреса, відкриває ту саму сторінку оголошення, що й адреса розділу. Банер тут показувався б двічі.',
    },
  },
  // Visitor accounts — registration is active immediately, no e-mail step.
  // Both pages explain themselves when the owner closes their door.
  { path: '/login', element: <LoginPage />, page: { type: 'service', name: 'Вхід' } },
  { path: '/register', element: <RegisterPage />, page: { type: 'service', name: 'Реєстрація' } },
  {
    path: '/account',
    element: gated(<AccountPage />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Особистий кабінет' },
  },
  {
    path: '/account/payments',
    element: gated(<AccountPaymentsPage />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Платежі та баланс' },
  },
  {
    path: '/account/history',
    element: gated(<AccountHistoryPage />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Останні операції' },
  },
  {
    // «Мій тариф» — коротка адреса вкладки ?tab=tariff кабінету.
    path: '/account/tariff',
    element: gated(<AccountTabRedirect />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Мій тариф' },
  },
  {
    // «Мої просування» — коротка адреса вкладки ?tab=promotions.
    path: '/account/promotions',
    element: gated(<AccountTabRedirect />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Мої просування' },
  },
  {
    // «Моя реклама» — коротка адреса вкладки ?tab=ads.
    path: '/account/ads',
    element: gated(<AccountTabRedirect />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Моя реклама' },
  },
  {
    // «Повідомлення» — коротка адреса вкладки ?tab=messages.
    path: '/account/messages',
    element: gated(<AccountTabRedirect />, 'accounts', ACCOUNT_OFF),
    page: { type: 'service', name: 'Повідомлення в кабінеті' },
  },
  // Shopping cart — lines live in the shared cart store, the placed order is
  // stored in the `carts` collection (admin: «Замовлення»)
  { path: '/cart', element: <CartPage />, page: { type: 'service', name: 'Кошик' } },
  // Обрані товари — ❤️ на картці товару додає в цей список
  { path: '/favorites', element: <FavoritesPage />, page: { type: 'service', name: 'Обрані товари' } },
  { path: '/checkout', element: <CheckoutPage />, page: { type: 'service', name: 'Оформлення замовлення' } },
  // Оплата послуги для об'явлення — VIP / ТОП / план розміщення. Стоїть ПЕРЕД
  // /payment/:orderId: дві частини після «/payment» — це завжди послуга, одна —
  // замовлення, тож сторінки ніколи не перехоплюють одна одну.
  {
    path: '/payment/:kind/:id',
    element: gated(<ServiceCheckoutPage />, 'accounts', SERVICE_OFF),
    page: { type: 'service', name: 'Оплата послуги' },
  },
  {
    // Рахунок за тариф: «Купити» на сторінці тарифів веде просто сюди.
    path: '/payment/tariff/:orderId',
    element: gated(<TariffInvoicePage />, 'accounts', TARIFF_OFF),
    page: { type: 'service', name: 'Рахунок за тариф' },
  },
  {
    // Оплата замовлення — картка, сума та підтвердження переказу.
    path: '/payment/:orderId',
    element: <PaymentPage />,
    page: { type: 'service', name: 'Оплата замовлення' },
  },
  // Робота та вакансії — вакансії з колекції `jobs`, редагуються в адмінці.
  { path: '/jobs', element: <JobsPage />, page: { type: 'jobs', name: 'Робота та вакансії' } },
  { path: '/jobs/:slug', element: <JobDetailPage />, page: { type: 'jobs', name: 'Вакансія' } },
  // Тарифи та просування — пакети публікацій і платні послуги.
  { path: '/tariffs', element: <TariffsPage />, page: { type: 'content', name: 'Тарифи та просування' } },
  // Маркетплейс — довідник схвалених магазинів.
  {
    path: '/sellers',
    element: gated(<SellersPage />, 'seller', SELLERS_OFF),
    page: { type: 'seller', name: 'Продавці' },
  },
  // Заявка продавця та сторінка статусу перевірки. Обидві стоять ПЕРЕД
  // /seller/:slug, щоб «register» і «pending» не читалися як slug.
  {
    path: '/seller/register',
    element: gated(<SellerRegisterPage />, 'seller', SELLER_REGISTER_OFF),
    page: { type: 'service', name: 'Заявка продавця' },
  },
  {
    path: '/seller/pending',
    element: gated(<SellerPendingPage />, 'seller', SELLER_CABINET_OFF),
    page: { type: 'service', name: 'Заявка на перевірці' },
  },
  {
    // Кабінет продавця більше не окремий акаунт: старе посилання веде в
    // /account разом зі своєю вкладкою, щоб закладки не ламалися.
    path: '/seller/dashboard',
    element: <SellerCabinetRedirect />,
    page: {
      type: 'service',
      name: 'Кабінет продавця (переадресація)',
      note: 'Стара адреса кабінету продавця — веде в особистий кабінет.',
    },
  },
  // Публічна сторінка магазину: /seller/<slug>
  {
    path: '/seller/:slug',
    element: gated(<SellerProfilePage />, 'seller', SHOP_OFF),
    page: { type: 'shop', name: 'Сторінка магазину' },
  },
  // Внутрішній чат покупець ↔ продавець.
  {
    path: '/messages',
    element: gated(<ChatPage />, 'chat', CHAT_OFF),
    page: { type: 'service', name: 'Повідомлення' },
  },
  {
    path: '/messages/:id',
    element: gated(<ChatPage />, 'chat', CHAT_OFF),
    page: { type: 'service', name: 'Діалог' },
  },
  // ── «Тов-баннер»: продаж рекламного місця на сторінці оголошення ──
  // Один шлях покупця для гостя й для зареєстрованого продавця. Жоден із трьох
  // маршрутів НЕ замкнений на перемикач акаунтів: гість мусить купити банер
  // без реєстрації.
  {
    path: '/advertising/product-banner/:orderNumber/pay',
    element: <ProductBannerPayPage />,
    page: { type: 'service', name: 'Оплата банера' },
  },
  {
    path: '/advertising/product-banner',
    element: <ProductBannerOrderPage />,
    // A step of an ORDER, not a reading page: it is typed like the cart and the
    // checkout, so the panel honestly says «реклами немає» instead of selling a
    // place this form will never draw. A competitor's strip inside the site's
    // own order form is also exactly what a buyer does not need mid-purchase.
    page: { type: 'service', name: 'Замовити банер' },
  },
  {
    path: '/advertising/order-status',
    element: <BannerOrderStatusPage />,
    page: { type: 'service', name: 'Стан замовлення банера' },
  },
]

// ── The panel reads THIS list ──────────────────────────────────────────────
// «Місця розміщення» in the admin panel shows every public page above. It does
// not import this file to get them — that would close a loop straight back into
// the panel (this file imports blocks.jsx, which mounts AdminApp) and the
// production bundle would die on «Cannot access … before initialization» before
// React ever mounted. The list is handed over instead: one array, one reader,
// and the arrow between the two layers points one way only.
registerSiteRoutes(SITE_PAGES)

// One <Route> per page, added inside the <Layout> route — Layout draws the
// header and footer, so a page renders only its own content.
// blockRoutes stays outside it: a block brings its own chrome.
export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          {SITE_PAGES.map((entry) => (
            <Route key={entry.path} path={entry.path} element={entry.element} />
          ))}
          {/* Будь-яка інша адреса — не порожня сторінка, а пояснення й дорога
              назад. Без цього маршруту невідомий шлях рендерив шапку й підвал
              навколо порожнього <main>. */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {blockRoutes.map((route) => (
          <Route key={route.path} path={route.path} element={route.element} />
        ))}
      </Routes>
    </BrowserRouter>
  )
}
