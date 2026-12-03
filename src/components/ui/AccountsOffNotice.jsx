import { Link } from 'react-router-dom'
import { useAuthSettings } from '../../store/authSettings.jsx'

// «Акаунти вимкнено» — the one calm notice every gated page shows when the
// owner has switched the user side of the site off in the admin panel
// («Доступ і реєстрація»).
//
// It is deliberately quiet: a muted surface, one short explanation and a single
// green link back to the catalogue. No form, no error, no dead button — a
// visitor who followed an old link should understand in one glance what
// happened and where to go next.
//
// Used two ways:
//   <AccountsOffNotice … />            — render the notice directly
//   <AccountsGate>…</AccountsGate>     — render children only while accounts
//                                        are on, otherwise the notice

const ICONS = {
  lock: ['M4 10h16v11H4z', 'M8 10V7a4 4 0 0 1 8 0v3', 'M12 15v2'],
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8'],
  store: ['M3 9l1.6-5h14.8L21 9', 'M4 9v11h16V9', 'M9 20v-6h6v6'],
  chat: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
}

function NoticeIcon({ name = 'lock' }) {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {(ICONS[name] || ICONS.lock).map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

export default function AccountsOffNotice({
  title = 'Акаунти на сайті вимкнено',
  text = 'Власник магазину тимчасово вимкнув вхід, реєстрацію та все, що з ними пов’язано. Каталог, кошик і замовлення працюють як звичайно.',
  actionTo = '/catalog',
  actionLabel = 'Перейти до каталогу',
  hint = '',
  icon = 'lock',
  compact = false,
}) {
  return (
    <section className={compact ? 'py-10' : 'bg-bg pb-10 pt-4 sm:pt-5'}>
      <div className={compact ? '' : 'max-w-xl mx-auto px-4 sm:px-6 lg:px-8'}>
        <div className="rounded-2xl border border-line bg-surface px-6 py-10 text-center shadow-sm sm:px-10">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-line bg-bg text-text-muted">
            <NoticeIcon name={icon} />
          </span>

          <h1 className="mt-5 font-serif text-2xl font-bold text-text sm:text-3xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-text-muted">{text}</p>

          {actionTo ? (
            <Link
              to={actionTo}
              className="mt-7 inline-flex items-center justify-center gap-2 rounded-xl bg-buy px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-buy/25 transition-all duration-200 hover:brightness-110 active:scale-[.98]"
            >
              {actionLabel}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </Link>
          ) : null}

          {hint ? <p className="mt-5 text-xs leading-relaxed text-text-muted/80">{hint}</p> : null}
        </div>
      </div>
    </section>
  )
}

/**
 * Route guard for every page that only exists while accounts are on.
 *
 * `feature` picks which switch decides:
 *   'accounts' (default) — the whole user side (cabinet, chat, shops)
 *   'seller'             — shops and the seller cabinet
 *   'chat'               — the internal chat
 *   'login' / 'register' — one door only
 */
export function AccountsGate({ feature = 'accounts', children, ...noticeProps }) {
  const settings = useAuthSettings()

  // While the switches are still loading we render the page: a flash of the
  // notice on every reload would be worse than a moment of the real content.
  if (settings.loading) return children

  const open =
    feature === 'login'
      ? settings.canLogin
      : feature === 'register'
        ? settings.canRegister
        : feature === 'seller'
          ? settings.sellerFeaturesEnabled
          : feature === 'chat'
            ? settings.chatEnabled
            : settings.accountsEnabled

  if (open) return children
  return <AccountsOffNotice {...noticeProps} />
}
