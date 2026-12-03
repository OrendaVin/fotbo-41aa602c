import { Link } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import { useWallet } from '../../store/walletStore.jsx'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { listingTier } from '../../lib/listingTiers.js'
import { isOpenPayment } from '../../lib/payments.js'
import { money, signedMoney, transactionType } from '../../lib/wallet.js'
import { PageHead } from '../../components/layout/PageShell.jsx'
import PresenceAvatar from '../../components/ui/PresenceAvatar.jsx'
import RatingStars from '../../components/ui/RatingStars.jsx'
import TopupPromoBanner from './TopupPromoBanner.jsx'
import { Counter, CounterGrid } from './tariffUi.jsx'

// «Огляд кабінету» — головна панель особистого кабінету.
// Усі цифри (баланс, оголошення, повідомлення, рейтинг, останні операції)
// приходять із живих сервісів без жодних вигаданих значень.
//
// The screen follows the site's compact contract (see src/design-system.md):
// a tight page head, four counters in ONE row of dense cells, then a two-column
// ledger from `xl` — actions and money on the left, the account itself on the
// right. Nothing here is a 200px-tall card: every block is a bordered sheet
// whose height is decided by its content, and the counters use the same
// `Counter` primitive as «Мій тариф», so the figures read at one size across
// the whole cabinet.
//
// No progress bar and no percentage is drawn for a listing: the cabinet prints
// what the server knows (tier, price, stock) and never an invented «85 %».

function shortDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** The head band of a cabinet sheet: title on the left, one action on the right. */
function SheetHead({ title, hint, action }) {
  return (
    <header className="flex items-center justify-between gap-2 border-b border-line px-3.5 py-2">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <h3 className="font-sans text-[12.5px] font-extrabold leading-tight text-text">{title}</h3>
        {hint && (
          <span className="truncate font-sans text-[10.5px] leading-tight text-text-muted">
            {hint}
          </span>
        )}
      </div>
      {action}
    </header>
  )
}

export default function AccountOverviewPanel({
  products = [],
  orders = [],
  unreadMessages = 0,
  conversationsCount = 0,
  onNavigate,
}) {
  const { user, seller, sellerStatus } = useAuth()
  const { t } = useSiteTexts()
  const { balance, transactions, promotion, pending, payments } = useWallet()
  const { chatEnabled, sellerFeaturesEnabled } = useAuthSettings()

  // The shop's name comes from the owner's site texts, so renaming the site in
  // the panel renames it in the cabinet too.
  const brandName = t('brand.name', '')

  const firstName = String(user?.name || 'Користувач').trim()
  const hasApprovedShop = Boolean(seller && sellerStatus === 'approved' && sellerFeaturesEnabled)

  const approvedProducts = products.filter((p) =>
    ['approved', 'auto_approved'].includes(String(p.moderationStatus || 'approved'))
  )
  const vipCount = approvedProducts.filter((p) => listingTier(p) === 'vip').length
  const topCount = approvedProducts.filter((p) => listingTier(p) === 'top').length

  const displayRating =
    seller && Number(seller.rating) > 0 ? Number(seller.rating) : Number(user?.rating) || 0
  const reviewsCount = seller ? Number(seller.reviewsCount) || 0 : 0
  const memberYear = user?.createdAt
    ? new Date(user.createdAt).getFullYear()
    : new Date().getFullYear()

  const pendingPayments = (Array.isArray(payments) ? payments : []).filter(isOpenPayment)
  const recentTx = (Array.isArray(transactions) ? transactions : []).slice(0, 6)
  const topListings = products.slice(0, 3)

  const quickActions = [
    {
      key: 'create',
      icon: '＋',
      title: 'Подати оголошення',
      hint: 'Продати, купити, обміняти',
      show: sellerFeaturesEnabled,
      action: () => onNavigate('create'),
    },
    {
      key: 'tariff',
      icon: '◆',
      title: 'Мій тариф',
      hint: 'Пакет, публікації та історія оплат',
      show: true,
      action: () => onNavigate('tariff'),
    },
    {
      key: 'payments',
      icon: '₴',
      title: 'Поповнити баланс',
      hint: 'Додати кошти на рекламу',
      show: true,
      action: () => onNavigate('payments'),
    },
    {
      key: 'promotions',
      icon: '✦',
      title: 'Мої просування',
      hint: 'VIP і ТОП для оголошень',
      show: sellerFeaturesEnabled,
      action: () => onNavigate('promotions'),
    },
    {
      key: 'banners',
      icon: '▧',
      title: 'Банерна реклама',
      hint: 'Реклама на сторінках сайту',
      show: true,
      action: () => onNavigate('banners'),
    },
    {
      key: 'messages',
      icon: '✉',
      title: 'Повідомлення',
      hint:
        unreadMessages > 0
          ? `${unreadMessages} непрочитаних`
          : 'Спілкування з покупцями',
      show: chatEnabled,
      action: () => onNavigate('messages'),
    },
    {
      key: 'listings',
      icon: '▤',
      title: hasApprovedShop ? 'Мої оголошення' : 'Стати продавцем',
      hint: hasApprovedShop ? 'Редагувати та керувати' : `Відкрити магазин на ${brandName}`,
      show: sellerFeaturesEnabled,
      action: () => onNavigate('listings'),
    },
  ].filter((item) => item.show)

  return (
    <div className="space-y-3">
      {/* ── Head ────────────────────────────────────────────────────────── */}
      <PageHead
        kicker="Кабінет · огляд"
        title={`Вітаємо, ${firstName}`}
        titleAs="h2"
        lead="Оголошення, реклама, баланс і повідомлення — усе під рукою."
        aside={
          <>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-buy px-3 py-1.5 font-sans text-[11.5px] font-bold text-white transition-all hover:bg-buy-dark active:scale-[0.98]"
            >
              ＋ Поповнити баланс
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tariff')}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[11.5px] font-bold text-text transition-colors hover:border-primary/50 hover:text-primary"
            >
              ◆ Мій тариф
            </button>
          </>
        }
      />

      {/* ── Money waiting for a decision — one line each, no cards ──────── */}
      {(Number(pending?.count) > 0 || pendingPayments.length > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {Number(pending?.count) > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/[0.06] px-2.5 py-1 font-sans text-[11px] font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              <span className="font-extrabold tabular-nums">{money(pending.amount)}</span>
              <span className="font-normal">на перевірці — поповнення</span>
            </button>
          )}
          {pendingPayments.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-buy/30 bg-buy/[0.06] px-2.5 py-1 font-sans text-[11px] font-semibold text-buy transition-colors hover:bg-buy/10"
            >
              <span className="font-extrabold tabular-nums">
                {money(pendingPayments.reduce((sum, row) => sum + (Number(row.amount) || 0), 0))}
              </span>
              <span className="font-normal">оплата карткою — чекає підтвердження</span>
            </button>
          )}
        </div>
      )}

      {promotion && <TopupPromoBanner promotion={promotion} compact />}

      {/* ── Four figures, one row of dense cells ────────────────────────── */}
      <CounterGrid columns={4}>
        <Counter value={money(balance)} label="Баланс" hint="на рекламу й просування" />
        <Counter
          value={hasApprovedShop ? approvedProducts.length : 0}
          label="Оголошення"
          hint={
            hasApprovedShop
              ? `${vipCount} VIP · ${topCount} ТОП`
              : seller
                ? 'магазин на перевірці'
                : 'магазин не відкрито'
          }
        />
        <Counter
          value={hasApprovedShop ? orders.length : conversationsCount}
          label={hasApprovedShop ? 'Замовлення' : 'Чати'}
          hint={
            hasApprovedShop
              ? `${unreadMessages} непрочитаних`
              : `${unreadMessages} непрочитаних повідомлень`
          }
        />
        <Counter
          value={displayRating > 0 ? displayRating.toFixed(1).replace('.', ',') : '—'}
          label="Рейтинг"
          hint={
            reviewsCount > 0
              ? `за ${reviewsCount} ${reviewsCount === 1 ? 'відгуком' : 'відгуками'}`
              : 'відгуків ще немає'
          }
          strong
        />
      </CounterGrid>

      {/* ── Two columns on a desk screen, one on a tablet and a phone ───── */}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,0.85fr)]">
        {/* Left: what to do next and what moved on the balance */}
        <div className="min-w-0 space-y-3">
          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <SheetHead title="Швидкі дії" hint="найпотрібніше в один клік" />
            <div className="grid grid-cols-2 gap-1.5 p-2.5 sm:grid-cols-3">
              {quickActions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.action}
                  className="flex min-w-0 items-center gap-2 rounded-lg border border-line bg-bg/60 px-2 py-2 text-left transition-colors hover:border-primary/45 hover:bg-surface active:scale-[0.99]"
                >
                  <span
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-primary/10 font-sans text-[12px] font-bold leading-none text-primary"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-sans text-[11.5px] font-bold leading-tight text-text">
                      {item.title}
                    </span>
                    <span className="mt-0.5 block truncate font-sans text-[10px] leading-tight text-text-muted">
                      {item.hint}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <SheetHead
              title="Останні операції"
              hint={balance > 0 ? `баланс ${money(balance)}` : undefined}
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('payments')}
                  className="shrink-0 font-sans text-[10.5px] font-bold text-primary transition-colors hover:text-primary/80"
                >
                  Уся історія →
                </button>
              }
            />

            {recentTx.length === 0 ? (
              <div className="px-3.5 py-4 text-center">
                <p className="font-sans text-[11.5px] font-bold text-text">
                  Операцій ще не було
                </p>
                <p className="mx-auto mt-0.5 max-w-sm font-sans text-[10.5px] leading-snug text-text-muted">
                  Тут з’являться поповнення балансу, бонуси та витрати на рекламу.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {recentTx.map((tx) => {
                  const meta = transactionType(tx.type)
                  const isOut = meta.tone === 'out'
                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-sans text-[11.5px] font-semibold leading-tight text-text">
                          {tx.description || meta.label}
                        </p>
                        <p className="mt-0.5 truncate font-sans text-[10px] leading-tight text-text-muted">
                          {shortDate(tx.createdAt)} · {isOut ? 'Оплачено' : 'Зараховано'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 font-sans text-[12px] font-extrabold tabular-nums ${
                          isOut ? 'text-text' : 'text-buy'
                        }`}
                      >
                        {signedMoney(tx.amount, tx.type)}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* One quiet dark strip instead of a gradient banner taking a third
              of the column: the action fits in a single line of the paper. */}
          <section className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-dark px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="font-sans text-[12px] font-extrabold leading-tight text-white">
                Зробіть оголошення помітнішим
              </p>
              <p className="mt-0.5 font-sans text-[10.5px] leading-snug text-white/60">
                VIP, ТОП або банер — оберіть формат просування.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('promotions')}
              className="shrink-0 rounded-lg bg-primary px-3 py-1.5 font-sans text-[11px] font-bold text-white transition-all hover:brightness-110 active:scale-[0.98]"
            >
              Переглянути
            </button>
          </section>
        </div>

        {/* Right: who is signed in and what he has on the shelf */}
        <div className="min-w-0 space-y-3">
          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <SheetHead
              title="Мій профіль"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('profile')}
                  className="shrink-0 font-sans text-[10.5px] font-bold text-primary transition-colors hover:text-primary/80"
                >
                  Редагувати
                </button>
              }
            />

            <div className="flex items-center gap-2.5 px-3.5 py-2.5">
              <PresenceAvatar
                name={user?.name}
                avatarUrl={user?.avatarUrl}
                lastSeenAt={user?.lastSeenAt}
                isOnline={user?.isOnline}
                size="sm"
              />
              <div className="min-w-0">
                <p className="truncate font-sans text-[12px] font-bold leading-tight text-text">
                  {user?.name}
                </p>
                <p className="truncate font-sans text-[10.5px] leading-tight text-text-muted">
                  {user?.login ? `@${user.login}` : user?.email}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <RatingStars value={displayRating} size={11} />
                  <span className="font-sans text-[10px] tabular-nums text-text-muted">
                    {displayRating > 0 ? displayRating.toFixed(1).replace('.', ',') : '—'}
                  </span>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-3 divide-x divide-line border-t border-line text-center">
              <div className="px-1.5 py-1.5">
                <dt className="font-sans text-[9px] font-bold uppercase tracking-[0.08em] text-text-muted">
                  відгуків
                </dt>
                <dd className="font-sans text-[12.5px] font-extrabold tabular-nums text-text">
                  {reviewsCount}
                </dd>
              </div>
              <div className="px-1.5 py-1.5">
                <dt className="font-sans text-[9px] font-bold uppercase tracking-[0.08em] text-text-muted">
                  оголошень
                </dt>
                <dd className="font-sans text-[12.5px] font-extrabold tabular-nums text-text">
                  {products.length}
                </dd>
              </div>
              <div className="px-1.5 py-1.5">
                <dt className="font-sans text-[9px] font-bold uppercase tracking-[0.08em] text-text-muted">
                  з нами з
                </dt>
                <dd className="font-sans text-[12.5px] font-extrabold tabular-nums text-text">
                  {memberYear}
                </dd>
              </div>
            </dl>
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <SheetHead
              title="Мої оголошення"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('listings')}
                  className="shrink-0 font-sans text-[10.5px] font-bold text-primary transition-colors hover:text-primary/80"
                >
                  Усі →
                </button>
              }
            />

            {!hasApprovedShop ? (
              <div className="px-3.5 py-2.5">
                <p className="font-sans text-[11px] leading-snug text-text-muted">
                  {seller
                    ? 'Ваш магазин зараз на перевірці. Щойно його схвалять, тут з’являться ваші оголошення.'
                    : `Хочете продавати товари на ${brandName}? Подайте коротку заявку на відкриття магазину.`}
                </p>
                <Link
                  to={seller ? '/seller/pending' : '/seller/register'}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-buy px-2.5 py-1 font-sans text-[11px] font-bold text-white transition-all hover:bg-buy-dark"
                >
                  {seller ? 'Статус заявки' : 'Відкрити магазин'}
                </Link>
              </div>
            ) : topListings.length === 0 ? (
              <div className="px-3.5 py-2.5">
                <p className="font-sans text-[11px] text-text-muted">Оголошень ще немає</p>
                <button
                  type="button"
                  onClick={() => onNavigate('create')}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-buy px-2.5 py-1 font-sans text-[11px] font-bold text-white transition-all hover:bg-buy-dark"
                >
                  ＋ Подати перше оголошення
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {topListings.map((item) => {
                  const tier = listingTier(item)
                  const inStock = item.inStock !== false
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 px-3.5 py-1.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-sans text-[11.5px] font-semibold leading-tight text-text">
                          {item.name}
                        </p>
                        <p className="mt-0.5 truncate font-sans text-[10px] leading-tight text-text-muted">
                          {money(item.price)} · {inStock ? 'в наявності' : 'продано'}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-1.5 py-[1px] font-sans text-[9px] font-extrabold uppercase tracking-[0.06em] ${
                          tier === 'vip'
                            ? 'border-primary/35 bg-primary/10 text-primary'
                            : tier === 'top'
                              ? 'border-buy/30 bg-buy/10 text-buy'
                              : 'border-line bg-bg text-text-muted'
                        }`}
                      >
                        {tier === 'vip' ? 'VIP' : tier === 'top' ? 'ТОП' : 'Звичайне'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <SheetHead title="Підказка" />
            <p className="px-3.5 py-2.5 font-sans text-[11px] leading-snug text-text-muted">
              Баланс — лише для послуг платформи: VIP, ТОП і банерної реклами. Розрахунки за
              товари покупець і продавець ведуть напряму.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
