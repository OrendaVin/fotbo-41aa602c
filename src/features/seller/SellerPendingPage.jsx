import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'

// The moderation gate (/seller/pending).
//
// Every seller surface hangs off this page: a shop that is still «на перевірці»
// or was rejected must not reach the cabinet, and a visitor who never applied
// is pointed at the form. The status always comes from the server record, so
// the owner's decision in the admin panel is what unlocks the cabinet.
export default function SellerPendingPage() {
  const { t } = useSiteTexts()
  const { user, seller, loading, sellerLoading, refreshSeller } = useAuth()
  const [refreshing, setRefreshing] = useState(false)

  const handleRefresh = async () => {
    setRefreshing(true)
    try {
      await refreshSeller()
    } finally {
      setRefreshing(false)
    }
  }

  const formatDate = (value) => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
  }

  const shell = (children) => (
    <section className="pt-4 sm:pt-5 pb-10 bg-bg">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="w-20 h-1 bg-gradient-to-r from-primary to-secondary rounded-full shadow-sm shadow-primary/30" />
        {children}
      </div>
    </section>
  )

  // --- Loading -------------------------------------------------------------
  if (loading || (user && sellerLoading && !seller)) {
    return shell(
      <div className="mt-8 animate-pulse space-y-4">
        <div className="h-8 w-2/3 rounded bg-surface" />
        <div className="h-40 rounded-2xl bg-surface" />
      </div>
    )
  }

  // --- Guest ---------------------------------------------------------------
  if (!user) {
    return shell(
      <>
        <div className="mt-6">
          <span className="inline-block bg-primary/15 text-primary text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-primary/30 uppercase tracking-wider">
            {t('seller.pending.badge', 'Кабінет продавця')}
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-text leading-tight">
            {t('seller.pending.guestTitle', 'Спочатку увійдіть')}
          </h1>
          <p className="mt-3 text-text-muted text-base sm:text-lg leading-relaxed">
            {t(
              'seller.pending.guestText',
              'Статус заявки видно лише з акаунта, з якого її подано. Увійдіть або створіть акаунт продавця.'
            )}
          </p>
        </div>
        <div className="mt-8 flex flex-col sm:flex-row gap-3 rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5">
          <Link
            to="/login"
            className="flex-1 text-center bg-primary text-white font-sans font-bold px-6 py-3 rounded-xl hover:brightness-110 active:scale-95 transition-all duration-200 shadow-lg shadow-primary/30"
          >
            {t('seller.pending.guestLogin', 'Увійти')}
          </Link>
          <Link
            to="/seller/register"
            className="flex-1 text-center bg-black/5 text-text font-sans font-semibold px-6 py-3 rounded-xl border border-black/10 hover:border-primary/50 hover:text-primary transition-all duration-200"
          >
            {t('seller.pending.guestRegister', 'Стати продавцем')}
          </Link>
        </div>
      </>
    )
  }

  // --- Signed in, but never applied ---------------------------------------
  if (!seller) {
    return shell(
      <>
        <div className="mt-6">
          <span className="inline-block bg-primary/15 text-primary text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-primary/30 uppercase tracking-wider">
            {t('seller.pending.badge', 'Кабінет продавця')}
          </span>
          <h1 className="font-serif text-2xl sm:text-4xl font-bold text-text leading-tight">
            {t('seller.pending.noShopTitle', 'Заявки ще немає')}
          </h1>
          <p className="mt-3 text-text-muted text-base sm:text-lg leading-relaxed">
            {t(
              'seller.pending.noShopText',
              `Ви увійшли як покупець. Щоб продавати на ${t('brand.name', 'сайті')}, заповніть заявку — ми перевіримо магазин і відкриємо кабінет.`
            )}
          </p>
        </div>
        <div className="mt-8 rounded-2xl border border-line bg-surface p-6 shadow-lg shadow-primary/5">
          <Link
            to="/seller/register"
            className="inline-flex items-center justify-center gap-2 bg-primary text-white font-sans font-semibold px-7 py-3.5 rounded-xl hover:brightness-110 active:scale-[.98] transition-all duration-200 shadow-lg shadow-primary/30"
          >
            {t('seller.pending.apply', 'Подати заявку продавця')}
          </Link>
        </div>
      </>
    )
  }

  const status = seller.status || 'pending'
  const isPending = status === 'pending'
  const isApproved = status === 'approved'
  const isRejected = status === 'rejected'

  const tone = isApproved
    ? { border: 'border-buy/40', chip: 'bg-buy/10 text-buy border-buy/30', dot: 'bg-buy' }
    : isRejected
      ? { border: 'border-sold/40', chip: 'bg-sold/10 text-sold border-sold/30', dot: 'bg-sold' }
      : { border: 'border-secondary/40', chip: 'bg-secondary/10 text-secondary border-secondary/30', dot: 'bg-secondary' }

  const statusLabel = isApproved
    ? t('seller.pending.statusApproved', 'Магазин підтверджено')
    : isRejected
      ? t('seller.pending.statusRejected', 'Заявку відхилено')
      : t('seller.pending.statusPending', 'На перевірці')

  const headline = isApproved
    ? t('seller.pending.approvedTitle', 'Ваш магазин відкрито')
    : isRejected
      ? t('seller.pending.rejectedTitle', 'Заявку відхилено')
      : t('seller.pending.pendingTitle', 'Заявку надіслано')

  const lead = isApproved
    ? t(
        'seller.pending.approvedText',
        'Магазин схвалено — товари можна додавати в кабінеті. Кожен новий товар теж проходить коротку перевірку перед публікацією.'
      )
    : isRejected
      ? t(
          'seller.pending.rejectedText',
          'Власник не зміг підтвердити магазин. Причина вказана нижче — напишіть нам у Telegram, і ми переглянемо заявку ще раз.'
        )
      : t(
          'seller.pending.pendingText',
          'Ми перевіряємо назву магазину та телефон. Зазвичай це займає до 24 годин — оновіть статус пізніше, повторно подавати заявку не потрібно.'
        )

  const steps = [
    {
      key: 'submitted',
      title: t('seller.pending.stepSubmitted', 'Заявку подано'),
      done: true,
      text: formatDate(seller.createdAt),
    },
    {
      key: 'review',
      title: t('seller.pending.stepReview', 'Перевірка власником'),
      done: isApproved || isRejected,
      active: isPending,
      text: isPending
        ? t('seller.pending.stepReviewActive', 'Триває')
        : isApproved
          ? t('seller.pending.stepReviewDone', 'Пройдено')
          : t('seller.pending.stepReviewFailed', 'Не пройдено'),
    },
    {
      key: 'open',
      title: t('seller.pending.stepOpen', 'Магазин відкрито'),
      done: isApproved,
      active: false,
      text: isApproved
        ? t('seller.pending.stepOpenDone', 'Можна додавати товари')
        : t('seller.pending.stepOpenWaiting', 'Після схвалення'),
    },
  ]

  return shell(
    <>
      <div className="mt-6">
        <span className="inline-block bg-primary/15 text-primary text-xs font-bold px-4 py-1.5 rounded-full mb-4 border border-primary/30 uppercase tracking-wider">
          {t('seller.pending.badge', 'Кабінет продавця')}
        </span>
        <h1 className="font-serif text-2xl sm:text-4xl md:text-5xl font-bold text-text leading-tight">
          {headline}
        </h1>
        <p className="mt-3 text-text-muted text-base sm:text-lg leading-relaxed">{lead}</p>
      </div>

      {/* Status card */}
      <div className={`mt-8 rounded-2xl border bg-surface p-6 sm:p-8 shadow-lg shadow-primary/5 ${tone.border}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={`h-2.5 w-2.5 rounded-full ${tone.dot}`} />
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 font-sans text-xs font-bold uppercase tracking-[0.12em] ${tone.chip}`}
            >
              {statusLabel}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-black/5 px-4 py-2 text-sm font-semibold text-text transition-all duration-200 hover:border-primary/50 hover:text-primary disabled:opacity-60"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={refreshing ? 'animate-spin' : undefined}
            >
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            {refreshing
              ? t('seller.pending.refreshing', 'Оновлюємо…')
              : t('seller.pending.refresh', 'Оновити статус')}
          </button>
        </div>

        {/* Shop summary */}
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t('seller.pending.shopName', 'Магазин')}
            </dt>
            <dd className="mt-1 font-semibold text-text">{seller.name}</dd>
          </div>
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t('seller.pending.shopCity', 'Місто')}
            </dt>
            <dd className="mt-1 font-semibold text-text">{seller.city || '—'}</dd>
          </div>
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t('seller.pending.shopPhone', 'Телефон')}
            </dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-text">{seller.phone || '—'}</dd>
          </div>
          <div className="rounded-xl border border-line bg-bg/60 p-4">
            <dt className="font-sans text-xs font-semibold uppercase tracking-wider text-text-muted">
              {t('seller.pending.shopDate', 'Дата заявки')}
            </dt>
            <dd className="mt-1 font-semibold text-text">{formatDate(seller.createdAt)}</dd>
          </div>
        </dl>

        {/* Rejection reason */}
        {isRejected && seller.rejectionReason && (
          <div className="mt-5 rounded-xl border border-sold/40 bg-sold/10 p-4">
            <p className="font-sans text-xs font-bold uppercase tracking-[0.12em] text-sold">
              {t('seller.pending.reasonLabel', 'Причина')}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-text">{seller.rejectionReason}</p>
          </div>
        )}

        {/* Timeline */}
        <ol className="mt-7 space-y-4">
          {steps.map((step) => (
            <li key={step.key} className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                  step.done
                    ? 'border-buy/40 bg-buy/10 text-buy'
                    : step.active
                      ? 'border-secondary/40 bg-secondary/10 text-secondary'
                      : 'border-line bg-bg text-text-muted'
                }`}
              >
                {step.done ? '✓' : step.active ? '•' : ''}
              </span>
              <div className="min-w-0">
                <p className="font-sans text-sm font-semibold text-text">{step.title}</p>
                <p className="text-sm text-text-muted">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* Actions */}
        <div className="mt-7 flex flex-col sm:flex-row gap-3">
          {isApproved && (
            <>
              <Link
                to="/account?tab=listings"
                className="inline-flex items-center justify-center gap-2 bg-primary text-white font-sans font-semibold px-6 py-3 rounded-xl hover:brightness-110 active:scale-[.98] transition-all duration-200 shadow-lg shadow-primary/30"
              >
                {t('seller.pending.toCabinet', 'До моїх товарів')}
              </Link>
              <Link
                to={`/seller/${seller.slug}`}
                className="inline-flex items-center justify-center gap-2 border border-black/10 bg-black/5 px-6 py-3 rounded-xl font-sans font-semibold text-text hover:border-primary/50 hover:text-primary transition-all duration-200"
              >
                {t('seller.pending.toProfile', 'Мій публічний профіль')}
              </Link>
            </>
          )}

          {isPending && (
            <Link
              to="/catalog"
              className="inline-flex items-center justify-center gap-2 border border-black/10 bg-black/5 px-6 py-3 rounded-xl font-sans font-semibold text-text hover:border-primary/50 hover:text-primary transition-all duration-200"
            >
              {t('seller.pending.toCatalog', 'Поки що до каталогу')}
            </Link>
          )}

          {isRejected && (
            <a
              href={t('site.telegramUrl', 'https://t.me/Box_Pallet')}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 border border-black/10 bg-black/5 px-6 py-3 rounded-xl font-sans font-semibold text-text hover:border-primary/50 hover:text-primary transition-all duration-200"
            >
              {t('seller.pending.contactUs', 'Написати нам у Telegram')}
            </a>
          )}
        </div>
      </div>

      <p className="mt-6 text-sm text-text-muted">
        {t('seller.pending.help', 'Питання щодо перевірки?')}{' '}
        <Link
          to="/faq"
          className="font-semibold text-primary hover:brightness-110 transition-colors duration-200"
        >
          {t('seller.pending.helpLink', 'Часті питання')}
        </Link>
      </p>
    </>
  )
}
