import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../store/authStore.jsx'
import PageShell, { PageHead } from '../../components/layout/PageShell.jsx'
import useConversations from './useConversations.js'
import ConversationList from './ConversationList.jsx'
import ChatThread, { THREAD_PANE } from './ChatThread.jsx'

// ── /messages — the internal chat between buyers and sellers ──────────────
//
// Everything happens on the site: the server strips Telegram links, external
// URLs, @nicknames and phone numbers from every message before it is stored,
// and the owner can read every thread in full from the panel. A guest is asked
// to sign in first, because a thread always belongs to an account.
//
// The screen is the same ledger sheet as the rest of the marketplace: the shared
// page column, the shared head, ONE bordered pane divided by a hairline — no
// card per dialogue, no hero, no second panel. On a phone the pane shows the list
// first and then the open thread in the same place (one column, nothing to the
// right of the screen); from `lg` the two sit side by side.
//
// The height of the thread is decided inside ChatThread (one constant), so the
// full-screen chat and the cabinet's «Повідомлення» tab are the same box.

// The rail scrolls on a phone and takes exactly the thread's height from `lg`,
// so the split view has one bottom edge instead of a ragged one.
const ASIDE_SCROLL =
  'max-h-[74svh] overflow-y-auto lg:h-[74svh] lg:max-h-[600px] lg:min-h-[440px]'

export default function ChatPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { loading: authLoading } = useAuth()
  const {
    user,
    conversations,
    listLoading,
    thread,
    threadLoading,
    sending,
    error,
    lastBlocked,
    send,
    react,
  } = useConversations(id)

  const activeRow = conversations.find((row) => String(row.id) === String(id)) || null
  const unreadTotal = conversations.reduce((sum, row) => sum + (Number(row.unread) || 0), 0)

  // --- Session still being checked -----------------------------------------
  // A loading screen must still be NAMED (see src/design-system.md), otherwise
  // it is a blank page with a grey rectangle on it.
  if (authLoading) {
    return (
      <PageShell className="pb-10 pt-4 sm:pt-5">
        <PageHead kicker="Кабінет" title="Повідомлення" lead="Завантажуємо діалоги…" />
        <div className="mt-3 h-[420px] animate-pulse rounded-xl border border-line bg-surface" />
      </PageShell>
    )
  }

  // --- Guest ---------------------------------------------------------------
  if (!user) {
    return (
      <PageShell width="narrow" className="pb-10 pt-4 sm:pt-5">
        <PageHead
          kicker="Кабінет"
          title="Повідомлення"
          lead="Щоб листуватися з продавцем, увійдіть у свій акаунт: уся переписка зберігається тут, на сайті, і завжди доступна в кабінеті."
        />

        <div className="card-lit mt-4 rounded-xl border border-line bg-surface p-4">
          <p className="font-sans text-[12.5px] leading-snug text-text-muted">
            Діалог прив’язується до акаунта — так продавець бачить, хто йому пише,
            а історія листування не губиться.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <Link
              to="/login?next=%2Fmessages"
              className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
            >
              Увійти
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[12.5px] font-semibold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
            >
              Зареєструватися
            </Link>
          </div>
        </div>
      </PageShell>
    )
  }

  // --- Signed in -----------------------------------------------------------
  return (
    <PageShell className="pb-10 pt-4 sm:pt-5">
      <PageHead
        kicker="Кабінет"
        title="Повідомлення"
        lead="Пишіть продавцям напряму: уточнюйте стан товару, комплектацію й доставку. Посилання, телефони та нікнейми прибираються автоматично."
        aside={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-semibold text-text-muted">
              Діалогів
              <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-primary">
                {conversations.length}
              </span>
            </span>
            {unreadTotal > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-2.5 py-1.5 font-sans text-[10.5px] font-bold text-primary">
                Нових {unreadTotal}
              </span>
            )}
            <Link
              to="/sellers"
              className="inline-flex items-center rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-semibold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
            >
              Знайти продавця
            </Link>
          </>
        }
      />

      {error && !id && (
        <p className="mt-3 rounded-lg border border-danger/30 bg-danger/[0.07] px-3 py-2 font-sans text-[12px] font-semibold text-danger">
          {error}
        </p>
      )}

      <div className="card-lit mt-3 overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:grid-cols-[290px_1fr]">
        {/* Thread list — replaced by the open thread on a phone. */}
        <aside
          aria-label="Список діалогів"
          className={`min-w-0 border-line lg:border-r ${
            id ? 'hidden lg:block' : 'block'
          } ${ASIDE_SCROLL}`}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-line bg-surface px-3 py-2">
            <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-text-muted">
              Діалоги
            </p>
            <p className="font-sans text-[9.5px] font-semibold tabular-nums text-text-muted">
              {conversations.length}
            </p>
          </div>

          <ConversationList
            conversations={conversations}
            activeId={id}
            loading={listLoading}
          />
        </aside>

        {/* Open thread — on a phone it takes the place of the list. */}
        <div className="min-w-0">
          {id ? (
            <ChatThread
              thread={thread}
              row={activeRow}
              loading={threadLoading}
              error={error}
              sending={sending}
              onSend={send}
              onBack={() => navigate('/messages')}
              viewerId={user.id}
              blockedNotice={lastBlocked}
              onReact={react}
            />
          ) : (
            <div className={`hidden place-items-center px-6 text-center lg:grid ${THREAD_PANE}`}>
              <div>
                <p className="font-sans text-[13px] font-semibold text-text">
                  Оберіть діалог
                </p>
                <p className="mt-1 max-w-xs font-sans text-[11.5px] leading-snug text-text-muted">
                  Зліва — усі ваші листування. Щоб почати нове, відкрийте
                  оголошення і натисніть «Написати продавцю».
                </p>
                <Link
                  to="/catalog"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 font-sans text-[11.5px] font-semibold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
                >
                  До каталогу
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  )
}
