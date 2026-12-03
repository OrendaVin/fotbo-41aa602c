import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import useConversations from '../chat/useConversations.js'
import ConversationList from '../chat/ConversationList.jsx'
import ChatThread, { THREAD_PANE } from '../chat/ChatThread.jsx'
import { PageHead } from '../../components/layout/PageShell.jsx'

// ── «Повідомлення» — the chat inside the cabinet ───────────────────────────
//
// The same threads, the same filter and the same thread component as
// /messages: a buyer who starts a dialogue on a listing page finds it here, and
// a seller answers from here without leaving the cabinet. There is no second
// chat — this is a second DOOR to the one the site already has.
//
// The open dialogue lives in the address (`?tab=messages&conversation=<id>`),
// so a reload lands on the same thread, the browser's Back button returns to the
// list, and the link is bookmarkable. On a phone the pane shows the list first
// and then the thread in its place — one column, nothing to scroll sideways, and
// the thread's own back button returns to the list.
//
// A wide screen preselects the newest dialogue: an empty grey box next to a full
// list would be a wasted half of the screen.

export default function AccountChatPanel() {
  const [params, setParams] = useSearchParams()
  const openId = params.get('conversation') || ''
  // Desktop preselects the first thread; it is deliberately NOT written into the
  // address, so merely opening the tab does not rewrite the visitor's URL.
  // `autoOff` is the visitor's own «back»: once they close that thread by hand,
  // the panel must not put it back under the cursor on the next render.
  const [autoId, setAutoId] = useState('')
  const [autoOff, setAutoOff] = useState(false)

  const activeId = openId || autoId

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
  } = useConversations(activeId)

  useEffect(() => {
    if (autoOff || openId || autoId) return
    if (!conversations.length) return
    if (typeof window === 'undefined' || window.innerWidth < 1024) return
    setAutoId(String(conversations[0].id))
  }, [conversations, openId, autoId, autoOff])

  const select = (id) => {
    const next = new URLSearchParams(params)
    if (id) next.set('conversation', String(id))
    else next.delete('conversation')
    setParams(next, { replace: true })
    if (id) setAutoOff(false)
  }

  const closeThread = () => {
    if (openId) {
      select('')
      return
    }
    setAutoOff(true)
    setAutoId('')
  }

  const activeRow = conversations.find((row) => String(row.id) === String(activeId)) || null

  return (
    <div className="space-y-3">
      <PageHead
        kicker="Кабінет · повідомлення"
        title="Повідомлення"
        titleAs="h2"
        lead="Домовляйтеся з покупцями та продавцями тут, на платформі: історія листування зберігається й доступна з будь-якого пристрою."
        aside={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-semibold text-text-muted">
              Діалогів
              <span className="rounded-full border border-primary/30 bg-primary/10 px-1.5 py-[1px] font-sans text-[10.5px] font-extrabold tabular-nums text-primary">
                {conversations.length}
              </span>
            </span>
            <Link
              to={activeId ? `/messages/${activeId}` : '/messages'}
              className="inline-flex items-center rounded-lg border border-line bg-surface px-2.5 py-1.5 font-sans text-[10.5px] font-semibold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
            >
              На весь екран →
            </Link>
          </>
        }
      />

      {error && !activeId && (
        <p className="rounded-lg border border-danger/30 bg-danger/[0.07] px-3 py-2 font-sans text-[12px] font-semibold text-danger">
          {error}
        </p>
      )}

      <div className="card-lit overflow-hidden rounded-xl border border-line bg-surface lg:grid lg:grid-cols-[290px_1fr]">
        <aside
          aria-label="Список діалогів"
          className={`min-w-0 border-line lg:border-r ${
            activeId ? 'hidden lg:block' : 'block'
          } max-h-[74svh] overflow-y-auto lg:h-[74svh] lg:max-h-[600px] lg:min-h-[440px]`}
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
            activeId={activeId}
            loading={listLoading}
            onSelect={(id) => select(String(id))}
          />
        </aside>

        <div className="min-w-0">
          {activeId ? (
            <ChatThread
              thread={thread}
              row={activeRow}
              loading={threadLoading}
              error={error}
              sending={sending}
              onSend={send}
              onBack={closeThread}
              viewerId={user?.id}
              blockedNotice={lastBlocked}
              onReact={react}
            />
          ) : (
            <div className={`hidden place-items-center px-6 text-center lg:grid ${THREAD_PANE}`}>
              <div>
                <p className="font-sans text-[13px] font-semibold text-text">Оберіть діалог</p>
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

      <p className="font-sans text-[10.5px] leading-snug text-text-muted">
        Посилання, номери телефонів і назви месенджерів прибираються з
        повідомлень автоматично — так угода й оплата лишаються на сайті.
      </p>
    </div>
  )
}
