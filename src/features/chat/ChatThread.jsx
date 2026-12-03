import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import PresenceAvatar, { PresenceLine } from '../../components/ui/PresenceAvatar.jsx'
import MessageComposer from './MessageComposer.jsx'
import { isListingLive, listingLabel, listingPathOf } from './listingRef.js'

// ── The open conversation ──────────────────────────────────────────────────
//
// One thread, top to bottom: who is on the other side, WHICH ad this dialogue is
// about, the messages themselves and the composer. The same component serves the
// full-screen chat (/messages/:id) and the cabinet's «Повідомлення» tab, so the
// two never drift apart.
//
// The ad strip is not decoration. A seller answers questions about a specific
// item and a buyer may have three threads with the same shop; without the title
// and the price on screen both sides would have to guess which ad they are
// discussing. The strip is the whole line — photo, title, price — and it opens
// the ad; a listing that was deleted keeps its copy, says so, and is not a link.
//
// Outgoing messages sit on the right in the shop's green, the other side's on
// paper white. A message the server had to clean keeps a small notice under the
// bubble, so both sides see that a link or a phone number was removed.
//
// Supports photo/video attachments and emoji reactions.
//
// Height: the thread is a pane, not a growing page — it keeps a fixed height so
// the page behind it never scrolls into a 3000px column, and on a phone it is
// one column with no horizontal overflow (bubbles cap at 85% of the pane).

const EMOJI_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

/* The pane height, written once: 74% of the visible screen, capped at 600px and
   never shorter than 440px. Both callers (full screen and cabinet) then show
   exactly the same box, and the list rail takes the same values so the two
   columns of the split view always end on the same line. Plain utilities on
   purpose — a bare `min()` inside an arbitrary value can be dropped by the class
   scanner, and a pane without a height grows with every message. */
export const THREAD_PANE = 'h-[74svh] max-h-[600px] min-h-[440px]'
const PANE = `flex ${THREAD_PANE} flex-col overflow-hidden`

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })
}

function formatDay(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })
}

const smileIcon = (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M8 14s1.5 2 4 2 4-2 4-2" />
    <line x1="9" y1="9" x2="9.01" y2="9" />
    <line x1="15" y1="9" x2="15.01" y2="9" />
  </svg>
)

/** The six-reaction picker — shared by «add» and «already reacted» states. */
function ReactionPicker({ messageId, onReact, onDone }) {
  return (
    <div className="absolute bottom-full left-0 z-20 mb-1 flex gap-0.5 rounded-lg border border-line bg-surface p-1 shadow-lift">
      {EMOJI_REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => {
            onReact?.(messageId, emoji)
            onDone?.()
          }}
          className="grid h-7 w-7 place-items-center rounded text-base transition-colors duration-200 hover:bg-bg"
          aria-label={`Реакція ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  )
}

function MessageReactions({ reactions = [], messageId, onReact }) {
  const [showPicker, setShowPicker] = useState(false)

  const grouped = {}
  ;(reactions || []).forEach((reaction) => {
    grouped[reaction.emoji] = (grouped[reaction.emoji] || 0) + 1
  })
  const entries = Object.entries(grouped)

  return (
    <div className="relative mt-1 flex items-center gap-1">
      {/* A reaction already on the message is a button: pressing it again takes
          the visitor's own reaction away, which is what the server does. */}
      {entries.map(([emoji, count]) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onReact?.(messageId, emoji)}
          className="inline-flex items-center gap-0.5 rounded-full border border-line bg-surface px-1.5 py-0.5 text-[11px] transition-colors duration-200 hover:border-primary/40"
          title={`${count} ${count === 1 ? 'реакція' : 'реакцій'} — натисніть, щоб прибрати свою`}
          aria-label={`Прибрати реакцію ${emoji}`}
        >
          {emoji}
          {count > 1 && (
            <span className="font-sans text-[9.5px] font-bold tabular-nums text-text-muted">
              {count}
            </span>
          )}
        </button>
      ))}

      <button
        type="button"
        onClick={() => setShowPicker((open) => !open)}
        className="text-text-muted/60 transition-colors duration-200 hover:text-text-muted"
        title="Додати реакцію"
        aria-label="Додати реакцію"
        aria-expanded={showPicker}
      >
        {smileIcon}
      </button>

      {showPicker && (
        <ReactionPicker
          messageId={messageId}
          onReact={onReact}
          onDone={() => setShowPicker(false)}
        />
      )}
    </div>
  )
}

/** The ad strip: WHICH listing the dialogue is about, and the way to open it. */
function ListingRef({ listing }) {
  if (!listing) return null

  const path = listingPathOf(listing)
  const live = isListingLive(listing) && Boolean(path)
  const price = Number(listing.price) || 0

  const body = (
    <>
      {listing.imageUrl ? (
        <img
          src={listing.imageUrl}
          alt=""
          width={36}
          height={36}
          loading="lazy"
          className="h-9 w-9 shrink-0 rounded-md border border-line object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-surface font-sans text-[13px] text-text-muted"
        >
          ▧
        </span>
      )}

      <span className="min-w-0 flex-1">
        <span className="block font-sans text-[9px] font-bold uppercase tracking-[0.16em] text-text-muted">
          Оголошення
        </span>
        {/* «Оголошення видалене» comes from the label itself — one truth, one line. */}
        <span
          className={`mt-[1px] block truncate font-sans text-[12.5px] font-semibold leading-snug ${
            live ? 'text-text' : 'text-text-muted'
          }`}
        >
          {listingLabel(listing)}
        </span>
      </span>

      {price > 0 && (
        <span className="shrink-0 font-sans text-[12.5px] font-extrabold tabular-nums text-price">
          {price.toLocaleString('uk-UA')} ₴
        </span>
      )}

      {live && (
        <span aria-hidden="true" className="shrink-0 font-sans text-[13px] text-text-muted">
          →
        </span>
      )}
    </>
  )

  const shell = 'flex items-center gap-2.5 border-b border-line bg-bg/70 px-3 py-2'

  return live ? (
    <Link
      to={path}
      className={`${shell} transition-colors duration-200 hover:bg-primary/[0.05]`}
      title="Відкрити оголошення"
    >
      {body}
    </Link>
  ) : (
    <div className={shell}>{body}</div>
  )
}

export default function ChatThread({
  thread,
  row,
  loading,
  error,
  sending,
  onSend,
  onBack,
  viewerId,
  blockedNotice,
  onReact,
}) {
  const scrollRef = useRef(null)
  const messages = thread?.messages || []
  const conversation = thread?.conversation || null
  // A thread may be about the SHOP rather than an ad (started from the shop's
  // page): the server then sends an empty listing block. Such a thread has no
  // strip at all — «Оголошення видалене» would be a lie about a dialogue that
  // never had an ad.
  const rawListing = thread?.listing || null
  const listing = rawListing && (rawListing.id || rawListing.title) ? rawListing : null

  const asSeller = row
    ? row.viewerRole === 'seller'
    : Boolean(conversation) && String(conversation.buyerId) !== String(viewerId)

  // The newest message is brought into view by scrolling the message box only.
  // `scrollIntoView` would also scroll the page itself, so opening /messages
  // used to jump the whole window down to the chat.
  useEffect(() => {
    const box = scrollRef.current
    if (!box) return
    box.scrollTop = box.scrollHeight
  }, [messages.length, conversation?.id])

  if (loading) {
    return (
      <div className={`${PANE} gap-3 p-3`}>
        {[0, 1, 2, 3].map((key) => (
          <div
            key={key}
            className={`h-12 animate-pulse rounded-lg bg-bg ${key % 2 ? 'ml-auto w-2/3' : 'w-3/5'}`}
          />
        ))}
      </div>
    )
  }

  if (!conversation) {
    return (
      <div className={`${PANE} justify-center px-5 py-6 text-center`}>
        <p className="font-sans text-sm font-semibold text-text">
          {error || 'Діалог не знайдено'}
        </p>
        <p className="mx-auto mt-1.5 max-w-xs font-sans text-[12px] leading-snug text-text-muted">
          Відкрийте оголошення і натисніть «Написати продавцю» — листування
          з’явиться тут.
        </p>
        <Link
          to="/catalog"
          className="mx-auto mt-4 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
        >
          До каталогу
        </Link>
      </div>
    )
  }

  const counterpart = thread?.counterpart || null
  const counterpartName =
    counterpart?.name || (asSeller ? conversation.buyerName : row?.sellerName) || 'Співрозмовник'
  const counterpartAvatar =
    counterpart?.avatarUrl || (asSeller ? row?.buyerAvatarUrl : row?.sellerAvatarUrl) || ''
  const counterpartLastSeen =
    counterpart?.lastSeenAt || (asSeller ? row?.buyerLastSeenAt : row?.sellerLastSeenAt) || ''
  const shopSlug = counterpart?.slug || row?.sellerSlug || ''

  return (
    <div className={PANE}>
      {/* Who — one compact bar, never a hero. */}
      <div className="flex items-center gap-2.5 border-b border-line bg-surface px-3 py-2.5">
        <button
          type="button"
          onClick={onBack}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line text-text-muted transition-colors duration-200 hover:border-primary/50 hover:text-primary lg:hidden"
          aria-label="До списку діалогів"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <PresenceAvatar
          name={counterpartName}
          avatarUrl={counterpartAvatar}
          lastSeenAt={counterpartLastSeen}
          size="sm"
        />

        <div className="min-w-0 flex-1">
          <p className="truncate font-sans text-[13px] font-bold leading-tight text-text">
            {counterpartName}
          </p>
          <div className="flex flex-wrap items-center gap-x-2">
            <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.12em] text-text-muted">
              {asSeller ? 'Покупець' : 'Продавець'}
            </p>
            <PresenceLine lastSeenAt={counterpartLastSeen} className="text-[10.5px]" />
          </div>
        </div>

        {!asSeller && shopSlug && (
          <Link
            to={`/seller/${shopSlug}`}
            className="shrink-0 rounded-lg border border-line px-2.5 py-1.5 font-sans text-[11px] font-semibold text-text transition-colors duration-200 hover:border-primary/50 hover:text-primary"
          >
            Магазин
          </Link>
        )}
      </div>

      {/* Which ad — the reason this dialogue exists. */}
      <ListingRef listing={listing} />

      {/* Messages */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto bg-bg/50 p-3">
        {messages.length === 0 && (
          <div className="mx-auto max-w-xs border-t border-line pt-4 text-center">
            <p className="font-sans text-[12.5px] font-semibold text-text">
              Листування відкрито
            </p>
            <p className="mt-1 font-sans text-[11.5px] leading-snug text-text-muted">
              Напишіть перше повідомлення — відповідь прийде сюди, у кабінет.
            </p>
          </div>
        )}

        {messages.map((message, index) => {
          const mine = String(message.senderId) === String(viewerId)
          const previous = messages[index - 1]
          const showDay =
            !previous ||
            new Date(previous.createdAt).toDateString() !==
              new Date(message.createdAt).toDateString()

          return (
            <div key={message.id}>
              {showDay && (
                <p className="mb-1.5 text-center font-sans text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-muted/70">
                  {formatDay(message.createdAt)}
                </p>
              )}

              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] sm:max-w-[76%] ${mine ? 'items-end' : 'items-start'}`}>
                  {message.media?.length > 0 && (
                    <div className={`mb-1 flex flex-wrap gap-1 ${mine ? 'justify-end' : 'justify-start'}`}>
                      {message.media.map((item, mediaIndex) => (
                        <div
                          key={mediaIndex}
                          className="h-20 w-20 overflow-hidden rounded-lg border border-line bg-bg"
                        >
                          {item.type === 'video' ? (
                            <video
                              src={item.url}
                              className="h-full w-full object-cover"
                              muted
                              playsInline
                              preload="metadata"
                              controls
                            />
                          ) : (
                            <img
                              src={item.url}
                              alt=""
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {(message.text || !message.media?.length) && (
                    <div
                      className={`rounded-xl px-3 py-2 font-sans text-[13px] leading-relaxed ${
                        mine
                          ? 'rounded-br-sm bg-buy text-white'
                          : 'rounded-bl-sm border border-line bg-surface text-text'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{message.text}</p>
                    </div>
                  )}

                  <MessageReactions
                    reactions={message.reactions}
                    messageId={message.id}
                    onReact={onReact}
                  />

                  <div
                    className={`mt-1 flex items-center gap-2 font-sans text-[9.5px] text-text-muted ${
                      mine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    <span className="tabular-nums">{formatTime(message.createdAt)}</span>
                    {message.blocked && (
                      <span className="rounded bg-sold/10 px-1.5 py-0.5 font-semibold text-sold">
                        прибрано заборонений вміст
                      </span>
                    )}
                  </div>

                  {message.blocked && message.blockedReason && (
                    <p
                      className={`mt-1 max-w-xs rounded-lg border border-line bg-surface px-2 py-1 font-sans text-[10.5px] leading-snug text-text-muted ${
                        mine ? 'ml-auto' : ''
                      }`}
                    >
                      {message.blockedReason}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <MessageComposer
        onSend={onSend}
        sending={sending}
        disabled={!conversation}
        blockedNotice={blockedNotice}
      />
    </div>
  )
}
