import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import {
  adminCancelOrder,
  adminConfirmOrder,
  adminFetchOrder,
  adminFetchOrders,
  adminFetchSubscriptions,
  adminRejectOrder,
  fetchReceiptBlobUrl,
  openReceiptFile,
} from '../../services/tariffsApi.js'
import { list } from '../../services/api.js'
import {
  orderNumberLabel,
  receiptIsImage,
  receiptKindLabel,
  receiptSizeLabel,
  statusBadgeClass,
  statusDotClass,
  statusHint,
  canConfirmOrder,
  canRejectOrder,
} from '../../lib/orderStatus.js'
import { hryvnia, plural, subscriptionBalance, subscriptionIsLive, daysLeft } from '../../lib/tariffs.js'
import { copyText } from '../../lib/clipboard.js'
import { AdminIcon, TONE_CLASSES, dateTime, money } from './adminNav.js'
import { PageHead } from '../../components/layout/PageShell.jsx'

// «Оплати тарифів» — the queue where a receipt becomes a package.
//
// The buyer picks a package, the server freezes the conditions into an order and
// the invoice page asks for a transfer. The buyer attaches the bank's receipt and
// presses «Відправити оплату на перевірку». This screen is the other end:
//
//   • the order list, searchable by number, buyer or package, filterable by
//     status — the same read the server answers (/api/admin/tariff-orders);
//   • one opened order with EVERY number it was bought under: publications, the
//     term, the bundled VIP and ТОП, the frozen feature lines, the payment
//     purpose and the amount — all read from the order, never recomputed here;
//   • the receipt itself, opened as an image or a PDF from a token-protected
//     route, so a bank statement is never a public file;
//   • the two decisions. «Підтвердити оплату» credits the package exactly once
//     (the server refuses a second activation), «Відхилити оплату» demands a
//     reason and sends it to the buyer.
//
// Nothing on this screen can invent an amount: the panel prints what the order
// says and the confirm call takes only an id.

// The one field of a dense panel: 12.5px text, 6px vertical padding, so a
// search box sits in the same 32px rhythm as the filter pills beside it instead
// of towering over them.
const INPUT_SM =
  'w-full rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

const FILTERS = [
  { id: '', label: 'Усі', count: 'all' },
  { id: 'on_review', label: 'На перевірці', count: 'onReview' },
  { id: 'awaiting_payment', label: 'Чекають оплати', count: 'awaiting' },
  { id: 'paid', label: 'Оплачені', count: 'paid' },
  { id: 'rejected', label: 'Відхилені', count: 'rejected' },
]

/**
 * Tell the panel shell that the money queue changed.
 *
 * The pinned «Тарифи та оплати» block counts the receipts still waiting for a
 * decision. A decision taken on THIS screen changes that number, and the block
 * would otherwise keep announcing work that is already done until the owner
 * happened to open another screen. The shell listens for this event and re-reads
 * its counters (see AdminApp.jsx), so the badge drops the moment the last
 * receipt of the queue is confirmed.
 */
function broadcastTariffChange() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('market:tariff-changed'))
}

function Chip({ label, tone = 'neutral' }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
        TONE_CLASSES[tone] || TONE_CLASSES.neutral
      }`}
    >
      {label}
    </span>
  )
}

function StatusPill({ status }) {
  const label = String(status || '') === 'paid'
    ? 'Оплачено'
    : String(status || '') === 'on_review'
      ? 'На перевірці'
      : String(status || '') === 'rejected'
        ? 'Відхилено'
        : String(status || '') === 'cancelled'
          ? 'Скасовано'
          : 'Чекає оплати'
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
        status,
      )}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${statusDotClass(status)}`} />
      {label}
    </span>
  )
}

function StatTile({ label, value, hint, tone = '', onClick = null, active = false }) {
  // A tile that names a queue is also the shortest way to open it: pressing
  // «На перевірці» filters the list to exactly those orders.
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button', onClick } : {})}
      className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
        tone || 'border-line bg-surface'
      } ${onClick ? 'hover:border-primary/50' : ''} ${active ? 'ring-1 ring-primary/40' : ''}`}
    >
      <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-text-muted">{label}</p>
      <p className="font-serif text-base font-extrabold leading-tight tabular-nums text-text">{value}</p>
      {hint && <p className="truncate text-[9.5px] leading-snug text-text-muted" title={hint}>{hint}</p>}
    </Tag>
  )
}

/** One label → value row of the opened order. */
function Row({ label, children, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/70 py-1.5 last:border-0">
      <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-text-muted">{label}</span>
      <span
        className={`text-right text-[13px] tabular-nums ${
          strong ? 'font-bold text-text' : 'font-medium text-text'
        }`}
      >
        {children}
      </span>
    </div>
  )
}

/** A value the owner retypes into a bank app — one click copies it. */
function CopyLine({ label, value }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return undefined
    const timer = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(timer)
  }, [copied])

  if (!value) return null

  return (
    <div className="flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">{label}</span>
        <span className="block truncate text-[12px] font-semibold tabular-nums text-text">{value}</span>
      </span>
      <button
        type="button"
        onClick={async () => {
          const ok = await copyText(value)
          if (ok) setCopied(true)
        }}
        className="shrink-0 rounded-md border border-line bg-surface px-2 py-1 text-[10px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
      >
        {copied ? 'Скопійовано' : 'Копіювати'}
      </button>
    </div>
  )
}

// ---------------------------------------------------------------------------
// The story of one order — the journal the server writes, step by step.
//
// `tariffOrderEvents` holds one line per step: the order was created, the buyer
// attached the receipt, sent it for review, and the owner confirmed, rejected or
// cancelled it. The panel prints those lines as they are — it never invents a
// step — so «чому цей тариф активовано» always has an answer with a date and a
// name attached, even months later.
const EVENT_META = {
  created: { label: 'Замовлення створено', dot: 'bg-text-muted/50', text: 'text-text' },
  receipt_uploaded: { label: 'Квитанція прикріплена', dot: 'bg-primary', text: 'text-text' },
  submitted: { label: 'Надіслано на перевірку', dot: 'bg-primary', text: 'text-primary' },
  confirmed: { label: 'Оплату підтверджено', dot: 'bg-buy', text: 'text-buy' },
  rejected: { label: 'Оплату відхилено', dot: 'bg-sold', text: 'text-sold' },
  cancelled: { label: 'Замовлення скасовано', dot: 'bg-text-muted/50', text: 'text-text-muted' },
}

const ACTOR_LABEL = { admin: 'адміністратор', user: 'покупець', system: 'система' }

function OrderTimeline({ events }) {
  const rows = Array.isArray(events) ? events : []
  if (!rows.length) return null

  return (
    <div className="mt-3 rounded-xl border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">Історія замовлення</p>
        <span className="text-[10px] text-text-muted">{rows.length}</span>
      </div>
      <ol className="mt-2">
        {rows.map((event, index) => {
          const meta = EVENT_META[String(event.type || '')] || {
            label: String(event.type || 'Подія'),
            dot: 'bg-text-muted/40',
            text: 'text-text',
          }
          const last = index === rows.length - 1
          // A rejection's own message is the reason the owner typed, so it is
          // printed as the sentence under the step, not repeated twice.
          const detail = String(event.message || '').trim()
          return (
            <li key={event.id || index} className="flex gap-2 last:pb-0">
              <span className="relative flex w-2.5 shrink-0 justify-center" aria-hidden="true">
                <span className={`z-10 mt-[5px] h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                {!last && <span className="absolute bottom-0 top-[9px] w-px bg-line" />}
              </span>
              <span className={`min-w-0 flex-1 ${last ? '' : 'pb-2.5'}`}>
                <span className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className={`text-[11px] font-bold leading-tight ${meta.text}`}>{meta.label}</span>
                  <span className="text-[10px] tabular-nums text-text-muted">{dateTime(event.createdAt)}</span>
                </span>
                {detail && (
                  <span className="mt-0.5 block break-words text-[11px] leading-snug text-text-muted">{detail}</span>
                )}
                <span className="mt-0.5 block text-[9px] uppercase tracking-[0.08em] text-text-muted/80">
                  {ACTOR_LABEL[String(event.actorType || '')] || event.actorType || 'система'}
                </span>
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

// What a confirmed order actually handed over: one row per bundled VIP or ТОП
// placement. The seller spends them himself («Мої просування»), so the owner can
// see here whether a package's promotion was used or is still waiting for a
// listing to be chosen.
const ALLOCATION_TONE = { available: 'new', spent: 'done', expired: 'muted', cancelled: 'muted' }
const ALLOCATION_LABEL = {
  available: 'вільне',
  spent: 'використане',
  expired: 'завершилось',
  cancelled: 'скасоване',
}

function AllocationList({ rows }) {
  const list = Array.isArray(rows) ? rows : []
  if (!list.length) return null
  const free = list.filter((row) => String(row.status || '') === 'available').length

  return (
    <div className="mt-3 rounded-xl border border-line p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">Нараховані розміщення</p>
        <span className="text-[10px] tabular-nums text-text-muted">
          вільно {free} з {list.length}
        </span>
      </div>
      <ul className="mt-1.5 space-y-1">
        {list.map((row) => (
          <li
            key={row.id}
            className="flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-2 py-1.5"
          >
            <span className="shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-text-muted">
              {String(row.kind || '') === 'vip' ? 'VIP' : 'ТОП'}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-semibold text-text">
                {row.listingName || 'покупець ще не обрав об’явлення'}
              </span>
              {row.expiresAt && (
                <span className="block text-[9px] tabular-nums text-text-muted">
                  до {dateTime(row.expiresAt)}
                </span>
              )}
            </span>
            <Chip
              label={ALLOCATION_LABEL[String(row.status || '')] || String(row.status || '—')}
              tone={ALLOCATION_TONE[String(row.status || '')] || 'neutral'}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------------------
// The receipt, opened large.
//
// A bank slip is checked against the amount in the order, so the file has to be
// READABLE, not a 200-pixel thumbnail. The panel therefore opens it in a sheet
// of its own instead of a new browser tab: a pop-up window is blocked on many
// phones, and a buyer's statement should never be one blocked pop-up away from
// the decision to credit a package.
//
// The file lives outside the public folder, so it is fetched with the admin
// token as a blob and shown from that: an image can be zoomed to full size, a
// PDF is laid out in an inner frame, and both can be downloaded for the bank's
// own archive. Escape, the backdrop and the close button all dismiss the sheet.
function ReceiptViewer({ order, receipt, onClose }) {
  const orderId = order?.id || ''
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [zoomed, setZoomed] = useState(false)
  const isImage = receiptIsImage(receipt?.mimeType)

  useEffect(() => {
    if (!orderId) return undefined
    let alive = true
    let created = ''
    setUrl('')
    setError('')
    fetchReceiptBlobUrl(orderId, { asAdmin: true })
      .then((next) => {
        if (alive) {
          created = next
          setUrl(next)
        } else {
          URL.revokeObjectURL(next)
        }
      })
      .catch((err) => {
        if (alive) setError(String(err.message || err))
      })
    return () => {
      alive = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [orderId])

  // Escape closes the sheet, and the page behind it stops scrolling while it is
  // open — otherwise a phone scrolls the order list under the receipt. The
  // handler is read through a ref so the listeners are attached once.
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [])

  const name = receipt?.originalName || 'Квитанція'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Квитанція до замовлення ${orderNumberLabel(order)}`}
      className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-dark/70 p-3 backdrop-blur-sm sm:items-center sm:p-6"
    >
      {/* The backdrop is a button, so a click anywhere outside closes the sheet. */}
      <button
        type="button"
        aria-label="Закрити перегляд квитанції"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift shadow-dark/40">
        <div className="flex items-start gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">Квитанція</p>
            <p className="truncate text-[13px] font-bold text-text">
              Замовлення {orderNumberLabel(order)} · {receiptKindLabel(receipt?.mimeType)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрити"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-4 w-4" />
          </button>
        </div>

        <div className="bg-bg/60 p-2 sm:p-3">
          {error ? (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger">
              Не вдалося відкрити файл: {error}. Спробуйте ще раз або відкрийте його в новій вкладці.
            </p>
          ) : !url ? (
            <div className="grid h-48 place-items-center">
              <span className="flex items-center gap-2 text-[12px] text-text-muted">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                Завантажуємо квитанцію…
              </span>
            </div>
          ) : isImage ? (
            <button
              type="button"
              onClick={() => setZoomed((prev) => !prev)}
              title={zoomed ? 'Зменшити' : 'Збільшити'}
              className="block w-full overflow-auto rounded-lg border border-line bg-surface"
            >
              <img
                src={url}
                alt={`Квитанція до замовлення ${orderNumberLabel(order)}`}
                className={`mx-auto block w-auto object-contain transition-all ${
                  zoomed ? 'max-h-none max-w-none' : 'max-h-[60vh] max-w-full'
                }`}
              />
            </button>
          ) : (
            <iframe
              src={url}
              title={`Квитанція до замовлення ${orderNumberLabel(order)}`}
              className="h-[62vh] w-full rounded-lg border border-line bg-surface"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-4">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold text-text">{name}</span>
            <span className="block text-[10px] text-text-muted">
              {receiptSizeLabel(receipt?.size)}
              {receipt?.uploadedAt ? ` · ${dateTime(receipt.uploadedAt)}` : ''}
            </span>
          </span>
          {url && (
            <>
              <a
                href={url}
                download={name}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon paths={['M12 3v12', 'M7 11l5 5 5-5', 'M5 21h14']} className="h-3.5 w-3.5" />
                Завантажити
              </a>
              <button
                type="button"
                onClick={() => openReceiptFile(orderId, { asAdmin: true }).catch(() => {})}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
                У вкладці
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// «Тарифи покупців» — the packages that are live right now and the ones that
// already ran out.
//
// The order list answers «кто заплатил»; this list answers «що в кого діє»: who
// holds a package, how much of it is used, what is left of the bundled VIP and
// ТОП, and when it ends. Both were asked for in one breath («Активні тарифи»,
// «Завершені тарифи»), and both read the same subscriptions the confirm button
// credits — so a package activated a minute ago is here a minute ago.
//
// Nothing on this screen writes: a package is switched on by confirming a
// receipt, and it ends by itself. A bar that filled up on its own cannot be
// corrected here either — that is what the buyer's own «Мої просування» is for.
const SUB_TABS = [
  { id: 'live', label: 'Діючі' },
  { id: 'expired', label: 'Завершені' },
  { id: 'all', label: 'Усі' },
]

function SubscriptionRow({ row, name, email }) {
  const balance = subscriptionBalance(row)
  const total = Math.max(0, Number(row.publicationsTotal) || 0)
  const used = Math.min(total, Math.max(0, Number(row.publicationsUsed) || 0))
  const percent = total > 0 ? Math.round((used / total) * 100) : 0
  const isLive = subscriptionIsLive(row)
  const left = daysLeft(row.endsAt)
  const endingSoon = isLive && left > 0 && left <= 7

  return (
    <li className="px-3 py-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-serif text-[13px] font-extrabold tracking-tight text-text">{row.planName}</span>
            {isLive ? (
              <Chip label={endingSoon ? `залишилось ${left} дн.` : 'діє'} tone={endingSoon ? 'new' : 'done'} />
            ) : (
              <Chip label={String(row.status) === 'used_up' ? 'використано' : 'завершився'} tone="muted" />
            )}
            {row.orderNumber && (
              <span className="text-[10px] font-semibold tabular-nums text-text-muted">№{row.orderNumber}</span>
            )}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-text-muted">
            {name || email || 'Покупець'}
            {name && email ? ` · ${email}` : ''}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-[11px] font-bold tabular-nums text-text">
            {used} / {total} {plural(total, 'публікація', 'публікації', 'публікацій')}
          </p>
          <p className="text-[10px] tabular-nums text-text-muted">
            {dateTime(row.startsAt)} — {row.endsAt ? dateTime(row.endsAt) : 'без обмеження'}
          </p>
        </div>
      </div>

      {/* How much of the package is left, in one thin bar. */}
      <div className="mt-1.5 flex items-center gap-2">
        <span className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
          <span
            className={`block h-full rounded-full ${percent >= 100 ? 'bg-text-muted/50' : 'bg-primary'}`}
            style={{ width: `${Math.min(100, Math.max(2, percent))}%` }}
          />
        </span>
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-text-muted">
          вільно {balance.publications}
        </span>
      </div>

      {(Number(row.vipTotal) > 0 || Number(row.topTotal) > 0) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          {Number(row.vipTotal) > 0 && (
            <Chip label={`VIP ${balance.vip} з ${row.vipTotal}`} tone={balance.vip > 0 ? 'progress' : 'muted'} />
          )}
          {Number(row.topTotal) > 0 && (
            <Chip label={`ТОП ${balance.top} з ${row.topTotal}`} tone={balance.top > 0 ? 'progress' : 'muted'} />
          )}
          {row.priority === true && <Chip label="пріоритет" tone="new" />}
        </div>
      )}
    </li>
  )
}

function SubscriptionsView() {
  const [rows, setRows] = useState([])
  const [people, setPeople] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('live')
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [subs, users] = await Promise.all([
        adminFetchSubscriptions(),
        // Names are not stored on a subscription — it only knows a userId. The
        // buyers collection is the one place that maps it to a person, and a
        // missing read must never take the packages off the screen.
        list('users').catch(() => []),
      ])
      const byId = {}
      for (const user of Array.isArray(users) ? users : []) {
        if (user?.id) byId[String(user.id)] = { name: user.name || '', email: user.email || '' }
      }
      setPeople(byId)
      setRows(Array.isArray(subs) ? subs : [])
      setError('')
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const named = useMemo(
    () =>
      rows.map((row) => {
        const person = people[String(row.userId)] || {}
        return { ...row, personName: person.name || row.userName || '', personEmail: person.email || row.userEmail || '' }
      }),
    [rows, people],
  )

  const live = named.filter((row) => subscriptionIsLive(row))
  const expired = named.filter((row) => !subscriptionIsLive(row))
  const ending = live.filter((row) => {
    const left = daysLeft(row.endsAt)
    return left > 0 && left <= 7
  })
  const freePublications = live.reduce((sum, row) => sum + subscriptionBalance(row).publications, 0)

  const term = q.trim().toLowerCase()
  const shown = (tab === 'live' ? live : tab === 'expired' ? expired : named).filter((row) =>
    term
      ? [row.personName, row.personEmail, row.planName, row.orderNumber]
          .map((value) => String(value || '').toLowerCase())
          .some((value) => value.includes(term))
      : true,
  )

  return (
    <section className="ledger-panel min-w-0 overflow-hidden">
      <div className="grid grid-cols-2 gap-1.5 border-b border-line p-2.5 sm:grid-cols-4">
        <StatTile label="Діючі тарифи" value={live.length} hint="оплачені й активні" tone="border-buy/25 bg-buy/5" />
        <StatTile
          label="Завершуються"
          value={ending.length}
          hint={ending.length ? 'менше 7 днів' : 'нічого не спливає'}
          tone={ending.length ? 'border-primary/30 bg-primary/5' : ''}
        />
        <StatTile label="Вільно публікацій" value={freePublications} hint="у діючих пакетах" />
        <StatTile label="Завершені" value={expired.length} hint="за весь час" />
      </div>

      <div className="flex flex-col gap-2 border-b border-line p-2.5 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Пошук за покупцем або тарифом</span>
          <AdminIcon
            paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']}
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Покупець, пошта, тариф або номер замовлення"
            className={`${INPUT_SM} pl-8`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-1">
          {SUB_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                tab === item.id
                  ? 'border-primary bg-primary text-white shadow-sm shadow-primary/30'
                  : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="rounded-lg border border-line bg-surface px-2 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            Оновити
          </button>
        </div>
      </div>

      {error && <div className="px-3 py-2 text-[12.5px] text-danger">{error}</div>}

      {loading ? (
        <div className="space-y-1.5 p-2.5">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="h-9 animate-pulse rounded-lg bg-bg" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="px-4 py-8 text-center">
          <p className="text-sm font-semibold text-text">
            {tab === 'live' ? 'Діючих тарифів немає' : tab === 'expired' ? 'Завершених тарифів немає' : 'Нічого не знайдено'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-text-muted">
            {term
              ? 'За цим запитом нічого немає — змініть пошук або відкрийте іншу вкладку.'
              : tab === 'live'
                ? 'Тариф з’являється тут одразу після того, як ви підтвердите квитанцію покупця.'
                : 'Щойно строк пакета мине, він перейде на цю вкладку — нічого видаляти не потрібно.'}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {shown.slice(0, 200).map((row) => (
            <SubscriptionRow
              key={row.id}
              row={row}
              name={row.personName}
              email={row.personEmail}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

export default function TariffOrdersPanel() {
  const [orders, setOrders] = useState([])
  const [totals, setTotals] = useState({ all: 0, onReview: 0, awaiting: 0, paid: 0, rejected: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)

  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  // Every order by default: the queue with a decision pending is what the owner
  // came for, and it opens itself first in the list (see the effect below) — a
  // filter that hid the paid ones would also hide what the shop has earned.
  const [status, setStatus] = useState('')

  // Two answers on one screen: what came in (the receipts of this month) and
  // what is running (the packages bought before). The order queue is the one the
  // owner opens every day, so it stays the default view.
  const [mode, setMode] = useState('orders')

  const [selectedId, setSelectedId] = useState('')
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [blobUrl, setBlobUrl] = useState('')
  // The receipt, opened large in its own sheet (see ReceiptViewer below).
  const [viewerOpen, setViewerOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  // Closing an invoice nobody paid for. Separate from «Відхилити», because a
  // rejection answers a receipt while a cancellation closes an unpaid order.
  const [cancelling, setCancelling] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const detailRef = useRef(null)

  // The search runs on the server (it knows the number, the buyer and the
  // package name), so the field is debounced instead of filtering a stale copy.
  useEffect(() => {
    const timer = setTimeout(() => setTerm(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    try {
      const data = await adminFetchOrders({ q: term, status })
      setOrders(Array.isArray(data?.orders) ? data.orders : [])
      setTotals(data?.totals || { all: 0, onReview: 0, awaiting: 0, paid: 0, rejected: 0 })
      setError('')
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      if (!silent) setLoading(false)
    }
  }, [term, status])

  useEffect(() => {
    reload()
  }, [reload])

  // The first order of the queue opens itself, so the screen is never a list
  // waiting for a click: the owner sees the receipt he came for. The same rule
  // applies when a filter hides the opened order — the detail pane follows the
  // list instead of showing a record that is no longer on it.
  useEffect(() => {
    if (!orders.length) return
    const present = orders.some((row) => String(row.id) === String(selectedId))
    if (present) return
    const first = orders.find((row) => String(row.status) === 'on_review') || orders[0]
    setSelectedId(String(first.id))
  }, [orders, selectedId])

  const loadDetail = useCallback(async (orderId) => {
    if (!orderId) return
    setDetailLoading(true)
    try {
      const data = await adminFetchOrder(orderId)
      setDetail(data || null)
      setError('')
    } catch (err) {
      setError(String(err.message || err))
    } finally {
      setDetailLoading(false)
    }
  }, [])

  useEffect(() => {
    setRejecting(false)
    setReason('')
    setCancelling(false)
    setCancelReason('')
    setViewerOpen(false)
    setDetail(null)
    if (selectedId) loadDetail(selectedId)
  }, [selectedId, loadDetail])

  // The receipt lives outside the public folder, so it is read with the admin
  // token and shown from a blob URL the browser keeps in memory.
  useEffect(() => {
    setBlobUrl('')
    const receipt = detail?.receipt
    if (!receipt || !receiptIsImage(receipt.mimeType)) return undefined

    let alive = true
    let created = ''
    fetchReceiptBlobUrl(detail.order.id, { asAdmin: true })
      .then((url) => {
        if (alive) {
          created = url
          setBlobUrl(url)
        } else {
          URL.revokeObjectURL(url)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [detail])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(null), 8000)
    return () => clearTimeout(timer)
  }, [notice])

  const order = detail?.order || null
  const receipt = detail?.receipt || null
  const subscription = detail?.subscription || null
  // The server's own journal of this order and the placements it credited.
  const events = Array.isArray(detail?.events) ? detail.events : []
  const allocations = Array.isArray(detail?.allocations) ? detail.allocations : []

  const waitingSum = useMemo(
    () =>
      orders
        .filter((row) => String(row.status) === 'on_review')
        .reduce((sum, row) => sum + (Number(row.price) || 0), 0),
    [orders],
  )

  function select(orderId) {
    setSelectedId(String(orderId))
    if (typeof window !== 'undefined' && window.matchMedia('(max-width: 1279px)').matches) {
      setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    }
  }

  async function confirmOrder() {
    if (!order) return
    setBusy('confirm')
    setNotice(null)
    try {
      const data = await adminConfirmOrder(order.id)
      const sub = data?.subscription || null
      setNotice({
        tone: 'ok',
        text: sub
          ? `Оплату ${orderNumberLabel(order)} підтверджено — тариф ${sub.planName} активовано до ${dateTime(
              sub.endsAt,
            )}. Нараховано ${sub.publicationsTotal} ${plural(
              sub.publicationsTotal,
              'публікацію',
              'публікації',
              'публікацій',
            )}${sub.vipTotal ? `, VIP — ${sub.vipTotal}` : ''}${sub.topTotal ? `, ТОП — ${sub.topTotal}` : ''}.`
          : `Оплату ${orderNumberLabel(order)} підтверджено — тариф активовано.`,
      })
      broadcastTariffChange()
      await reload({ silent: true })
      await loadDetail(order.id)
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  async function rejectOrder() {
    if (!order) return
    if (reason.trim().length < 3) {
      setNotice({ tone: 'err', text: 'Вкажіть причину відхилення — її побачить покупець' })
      return
    }
    setBusy('reject')
    setNotice(null)
    try {
      await adminRejectOrder(order.id, reason.trim())
      setNotice({
        tone: 'ok',
        text: `Оплату ${orderNumberLabel(order)} відхилено. Причину надіслано покупцеві, тариф не активовано.`,
      })
      setRejecting(false)
      setReason('')
      broadcastTariffChange()
      await reload({ silent: true })
      await loadDetail(order.id)
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  async function cancelOrder() {
    if (!order) return
    setBusy('cancel')
    setNotice(null)
    try {
      await adminCancelOrder(order.id, cancelReason.trim())
      setNotice({
        tone: 'ok',
        text: `Замовлення ${orderNumberLabel(order)} скасовано. Покупець отримав повідомлення, тариф не активовано й нічого не списано.`,
      })
      setCancelling(false)
      setCancelReason('')
      broadcastTariffChange()
      await reload({ silent: true })
      await loadDetail(order.id)
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  const canReview = order ? canConfirmOrder(order) : false
  const canReject = order ? canRejectOrder(order) : false
  // An invoice is closed, not rejected, while no money has been confirmed: a
  // paid order can never be cancelled, and a credited package is never removed
  // by this screen.
  const canCancel = order ? !['paid', 'cancelled'].includes(String(order.status || '')) : false

  return (
    <div className="space-y-3">
      {/* ── Header ───────────────────────────────────────────────────────
          One tight block: kicker, a 20px title, a single lead line and the
          actions beside it. The gold rule that marks the head of a ledger sheet
          comes from `PageHead` itself — no extra decorative bar, no oversized
          heading and no empty band above the queue. */}
      <section className="ledger-panel p-3.5 sm:p-4">
        <PageHead
          kicker="Продажі сайту"
          title="Оплати тарифів"
          lead="Квитанції покупців: відкрийте файл, звірте суму й підтвердьте переказ — тариф, публікації та VIP/ТОП нарахуються самі, один раз на замовлення."
          aside={
            <>
              {/* Which half of the money screen is open. Both live here because a
                  receipt and the package it credits are two ends of one story. */}
              <div className="flex items-center gap-0.5 rounded-lg border border-line bg-bg/70 p-0.5">
                {[
                  { id: 'orders', label: 'Квитанції' },
                  { id: 'subscriptions', label: 'Тарифи покупців' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      mode === item.id ? 'bg-surface text-text shadow-sm' : 'text-text-muted hover:text-text'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => reload()}
                disabled={loading}
                aria-label="Оновити список"
                title="Оновити список"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                <AdminIcon paths={['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Оновити</span>
              </button>
              <Link
                to="/admin/tariffs"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
              >
                <AdminIcon name="tariff" className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Пакети й ціни</span>
              </Link>
            </>
          }
        />

        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-3 xl:grid-cols-5">
          <StatTile
            label="На перевірці"
            value={totals.onReview}
            hint={waitingSum ? `на суму ${money(waitingSum)}` : 'нічого не чекає'}
            tone="border-primary/30 bg-primary/5"
            onClick={() => {
              setMode('orders')
              setStatus('on_review')
            }}
          />
          <StatTile
            label="Чекають оплати"
            value={totals.awaiting}
            hint="квитанцію ще не надіслано"
            onClick={() => {
              setMode('orders')
              setStatus('awaiting_payment')
            }}
          />
          <StatTile
            label="Оплачені"
            value={totals.paid}
            hint="тариф активовано"
            onClick={() => {
              setMode('orders')
              setStatus('paid')
            }}
          />
          <StatTile
            label="Відхилені"
            value={totals.rejected}
            hint="покупець бачить причину"
            onClick={() => {
              setMode('orders')
              setStatus('rejected')
            }}
          />
          <StatTile
            label="Усього замовлень"
            value={totals.all}
            hint="за весь час"
            active={status === ''}
            onClick={() => {
              setMode('orders')
              setStatus('')
            }}
          />
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">{error}</div>
      )}

      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[12.5px] ${
            notice.tone === 'err' ? 'border-danger/30 bg-danger/10 text-danger' : 'border-buy/25 bg-buy/10 text-buy'
          }`}
        >
          <AdminIcon
            paths={
              notice.tone === 'err'
                ? ['M12 9v4', 'M12 17h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z']
                : ['M20 6 9 17l-5-5']
            }
            className="mt-0.5 h-4 w-4 shrink-0"
          />
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Закрити повідомлення"
            className="shrink-0 opacity-70 transition-opacity hover:opacity-100"
          >
            <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {mode === 'subscriptions' ? (
        <SubscriptionsView />
      ) : (
        <>
      {/* ── Filters ──────────────────────────────────────────────────────
          One strip, one line on a desktop: a compact search box and the state
          pills with their live counts. Every pill is a real filter the server
          answers (`?status=`), and the tiles above press the same ones. */}
      <section className="ledger-panel flex flex-col gap-2 p-2.5 sm:flex-row sm:items-center">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Пошук за номером, покупцем або тарифом</span>
          <AdminIcon
            paths={['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3']}
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Номер замовлення, покупець або назва тарифу"
            className={`${INPUT_SM} pl-8`}
          />
        </label>
        <div className="flex flex-wrap items-center gap-1">
          {FILTERS.map((filter) => (
            <button
              key={filter.id || 'all'}
              type="button"
              onClick={() => setStatus(filter.id)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition-colors ${
                status === filter.id
                  ? 'border-primary bg-primary text-white shadow-sm shadow-primary/30'
                  : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
              }`}
            >
              {filter.label}
              <span
                className={`rounded-full px-1 text-[9.5px] font-bold tabular-nums ${
                  status === filter.id ? 'bg-white/25 text-white' : 'bg-bg text-text-muted'
                }`}
              >
                {Number(totals[filter.count]) || 0}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ── The queue and the opened order ─────────────────────────────── */}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] xl:items-start">
        <section className="ledger-panel min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">
              Замовлення {orders.length ? `· ${orders.length}` : ''}
            </h2>
            {term && <span className="truncate text-[10.5px] text-text-muted">пошук: «{term}»</span>}
          </div>

          {loading ? (
            <div className="space-y-1.5 p-2.5">
              {[0, 1, 2, 3].map((row) => (
                <div key={row} className="h-9 animate-pulse rounded-lg bg-bg" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-semibold text-text">Тут поки нічого немає</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-text-muted">
                {term || status
                  ? 'За цим фільтром замовлень немає — змініть стан або очистіть пошук.'
                  : 'Щойно покупець надішле квитанцію, замовлення з’явиться тут, а ви отримаєте повідомлення в Telegram.'}
              </p>
            </div>
          ) : (
            <>
              {/* The column names of the dense table. They exist only where the
                  row really is a row — on a phone the same data stacks into two
                  lines and a header above it would name nothing. */}
              <div className="hidden border-b border-line bg-bg/40 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted md:grid md:grid-cols-[78px_minmax(0,1fr)_104px_84px] md:gap-x-2">
                <span>Замовлення</span>
                <span>Покупець і тариф</span>
                <span>Стан</span>
                <span className="text-right">Сума</span>
              </div>

              <ul className="divide-y divide-line">
                {orders.map((row) => {
                  const active = String(row.id) === String(selectedId)
                  return (
                    <li key={row.id} className={active ? 'bg-primary/[0.06]' : ''}>
                      <button
                        type="button"
                        onClick={() => select(row.id)}
                        aria-current={active ? 'true' : undefined}
                        className={`grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-1.5 text-left transition-colors md:grid-cols-[78px_minmax(0,1fr)_104px_84px] ${
                          active
                            ? 'shadow-[inset_3px_0_0_0_var(--color-primary)]'
                            : 'hover:bg-bg/70'
                        }`}
                      >
                        {/* № — with the state and the amount beside it on a phone. */}
                        <span className="col-span-2 flex min-w-0 items-center justify-between gap-2 md:col-span-1 md:block">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <span className="text-[12.5px] font-bold tabular-nums text-text">
                              {orderNumberLabel(row)}
                            </span>
                            {row.receipt && (
                              <AdminIcon
                                name="receipt"
                                className="h-3 w-3 shrink-0 text-primary md:hidden"
                              />
                            )}
                            <span className="md:hidden">
                              <StatusPill status={row.status} />
                            </span>
                          </span>
                          {/* The amount, printed on the phone on the same line as
                              the number so the whole order is one glance. */}
                          <span className="shrink-0 text-[12.5px] font-bold tabular-nums text-price md:hidden">
                            {hryvnia(row.price)}
                          </span>
                        </span>

                        {/* Who and what — the two facts a decision needs. */}
                        <span className="col-span-2 min-w-0 md:col-span-1">
                          <span className="block truncate text-[12px] font-semibold text-text">
                            {row.planName}
                            <span className="font-medium text-text-muted">
                              {' · '}
                              {row.userName || row.userEmail || 'покупець'}
                            </span>
                          </span>
                          <span className="flex flex-wrap items-center gap-x-1.5 text-[10px] text-text-muted">
                            <span className="tabular-nums">{dateTime(row.createdAt)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {row.publications} {plural(row.publications, 'публ.', 'публ.', 'публ.')}
                            </span>
                            {row.receipt && (
                              <span className="hidden items-center gap-1 md:inline-flex">
                                <span aria-hidden="true">·</span>
                                <AdminIcon name="receipt" className="h-2.5 w-2.5 text-primary" />
                                квитанція
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="hidden md:block">
                          <StatusPill status={row.status} />
                        </span>

                        <span className="hidden shrink-0 text-right text-[12.5px] font-bold tabular-nums text-price md:block">
                          {hryvnia(row.price)}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>

        {/* The opened order — everything it was bought under plus the decision. */}
        <section ref={detailRef} className="ledger-panel min-w-0 scroll-mt-20">
          {!selectedId ? (
            <div className="px-4 py-8 text-center text-xs text-text-muted">
              Оберіть замовлення зі списку, щоб побачити квитанцію та підтвердити оплату.
            </div>
          ) : detailLoading && !detail ? (
            <div className="space-y-2 p-3">
              <div className="h-20 animate-pulse rounded-xl bg-bg" />
              <div className="h-32 animate-pulse rounded-xl bg-bg" />
            </div>
          ) : !order ? (
            <div className="px-4 py-10 text-center text-xs text-text-muted">Замовлення не знайдено.</div>
          ) : (
            <div className="p-3.5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-muted">Замовлення</p>
                  <p className="font-serif text-lg font-extrabold leading-tight tabular-nums text-text">
                    {orderNumberLabel(order)}
                  </p>
                </div>
                <StatusPill status={order.status} />
              </div>

              <div className="mt-2.5 rounded-lg border border-line bg-bg/60 p-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-serif text-base font-extrabold tracking-tight text-text">{order.planName}</span>
                  <span className="font-serif text-xl font-extrabold tabular-nums text-price">
                    {hryvnia(order.price)}
                  </span>
                </div>
                <p className="mt-0.5 text-[10.5px] leading-snug text-text-muted">{statusHint(order.status)}</p>
              </div>

              <div className="mt-2">
                <Row label="Покупець">{order.userName || '—'}</Row>
                {order.userEmail && <Row label="Пошта">{order.userEmail}</Row>}
                <Row label="Створено">{dateTime(order.createdAt)}</Row>
                <Row label="Об’явлень у пакеті">{order.publications}</Row>
                <Row label="Термін дії">
                  {order.durationDays ? `${order.durationDays} дн.` : 'без обмеження'}
                </Row>
                <Row label="VIP-розміщень">{order.vipCount}</Row>
                <Row label="ТОП-розміщень">{order.topCount}</Row>
                {order.placementDays ? <Row label="Одне розміщення">{order.placementDays} дн.</Row> : null}
                {order.priority ? <Row label="Пріоритет">включено</Row> : null}
                <Row label="Статус" strong>
                  {order.statusLabel || order.status}
                </Row>
              </div>

              {Array.isArray(order.features) && order.features.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {order.features.map((line, index) => (
                    <li
                      key={`${line}-${index}`}
                      className="flex items-start gap-1.5 text-[11px] leading-snug text-text-muted"
                    >
                      <AdminIcon paths={['M20 6 9 17l-5-5']} className="mt-0.5 h-3 w-3 shrink-0 text-buy" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-3 space-y-1.5">
                <CopyLine label="Призначення платежу" value={order.paymentPurpose} />
              </div>

              {order.rejectReason && (
                <div className="mt-3 rounded-lg border border-sold/25 bg-sold/5 px-3 py-2 text-[11px] leading-relaxed text-sold">
                  <span className="font-bold">Причина відхилення: </span>
                  {order.rejectReason}
                </div>
              )}

              {subscription && (
                <div className="mt-3 rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-[11px] leading-relaxed text-buy">
                  <span className="font-bold">Тариф активовано. </span>
                  {dateTime(subscription.startsAt)} — {dateTime(subscription.endsAt)} · залишилось{' '}
                  {Math.max(0, Number(subscription.publicationsTotal) - Number(subscription.publicationsUsed))}{' '}
                  {plural(
                    Number(subscription.publicationsTotal) - Number(subscription.publicationsUsed),
                    'публікація',
                    'публікації',
                    'публікацій',
                  )}
                  {Number(subscription.vipTotal) > 0 || Number(subscription.topTotal) > 0 ? (
                    <>
                      {' '}
                      · VIP {Math.max(0, Number(subscription.vipTotal) - Number(subscription.vipUsed))}, ТОП{' '}
                      {Math.max(0, Number(subscription.topTotal) - Number(subscription.topUsed))}
                    </>
                  ) : null}
                </div>
              )}

              {allocations.length > 0 && <AllocationList rows={allocations} />}

              {/* ── The receipt ─────────────────────────────────────────── */}
              <div className="mt-3 rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">Квитанція</p>
                  {receipt && (
                    <span className="text-[10px] text-text-muted">{dateTime(receipt.uploadedAt)}</span>
                  )}
                </div>

                {!receipt ? (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-text-muted">
                    Покупець ще не прикріпив квитанцію. Підтверджувати нічого — замовлення чекає на переказ.
                  </p>
                ) : (
                  <>
                    {receiptIsImage(receipt.mimeType) && blobUrl ? (
                      <button
                        type="button"
                        onClick={() => setViewerOpen(true)}
                        className="group relative mt-2 block w-full overflow-hidden rounded-lg border border-line bg-bg"
                      >
                        <img
                          src={blobUrl}
                          alt={`Квитанція до замовлення ${orderNumberLabel(order)}`}
                          className="max-h-64 w-full object-contain"
                        />
                        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-dark/65 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-white opacity-0 transition-opacity group-hover:opacity-100">
                          Збільшити
                        </span>
                      </button>
                    ) : (
                      <div className="mt-2 flex items-center gap-2 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
                        <AdminIcon name="article" className="h-4 w-4 shrink-0 text-text-muted" />
                        <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-text">
                          {receipt.originalName || 'Квитанція'}
                        </span>
                        <span className="shrink-0 text-[10px] text-text-muted">{receiptSizeLabel(receipt.size)}</span>
                      </div>
                    )}
                    <div className="mt-2 flex items-center gap-1.5">
                      {/* Opening the file INSIDE the panel: a new tab is blocked on
                          many phones, and the decision to credit a package is
                          taken while looking at this slip. */}
                      <button
                        type="button"
                        onClick={() => setViewerOpen(true)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110"
                      >
                        <AdminIcon
                          paths={['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']}
                          className="h-3.5 w-3.5"
                        />
                        Переглянути квитанцію
                      </button>
                      <button
                        type="button"
                        onClick={() => openReceiptFile(order.id, { asAdmin: true }).catch(() => {})}
                        aria-label="Відкрити квитанцію в новій вкладці"
                        title="Відкрити в новій вкладці"
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
                      >
                        <AdminIcon paths={['M14 3h7v7', 'M21 3l-9 9']} className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1 text-[10px] text-text-muted">
                      {receiptKindLabel(receipt.mimeType)} · {receiptSizeLabel(receipt.size)}
                      {receipt.originalName ? ` · ${receipt.originalName}` : ''}
                    </p>
                  </>
                )}
              </div>

              {/* ── The decision ──────────────────────────────────────────
                  Two answers side by side, each a normal-width button: a full
                  screen-width bar for «Відхилити» would shout as loudly as the
                  green one, and the green one is the answer that pays. The
                  reason field opens inline, right under the two. */}
              <div className="mt-3">
                {canReview ? (
                  <>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={confirmOrder}
                        disabled={busy === 'confirm'}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-buy px-3 py-1.5 text-[12.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-60"
                      >
                        {busy === 'confirm' ? (
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        ) : (
                          <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-3.5 w-3.5" />
                        )}
                        Підтвердити оплату
                      </button>

                      <button
                        type="button"
                        onClick={() => setRejecting((prev) => !prev)}
                        disabled={!canReject || busy === 'reject'}
                        aria-expanded={rejecting}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-bold transition-colors disabled:opacity-50 ${
                          rejecting
                            ? 'border-sold/50 bg-sold/10 text-sold'
                            : 'border-sold/30 bg-surface text-sold hover:bg-sold/5'
                        }`}
                      >
                        <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3.5 w-3.5" />
                        {rejecting ? 'Скасувати відхилення' : 'Відхилити оплату'}
                      </button>
                    </div>

                    {rejecting && (
                      <div className="mt-1.5 rounded-lg border border-sold/25 bg-sold/5 p-2.5">
                        <label className="block">
                          <span className="block text-[9.5px] font-bold uppercase tracking-[0.13em] text-sold">
                            Причина відхилення
                          </span>
                          <textarea
                            rows={2}
                            value={reason}
                            onChange={(event) => setReason(event.target.value)}
                            placeholder="Наприклад: сума на квитанції не збігається з рахунком"
                            className={`${INPUT_SM} mt-1 border-sold/30 focus:border-sold focus:ring-sold/15`}
                          />
                        </label>
                        <p className="mt-1 text-[10px] leading-snug text-text-muted">
                          Покупець побачить цю причину в замовленні та зможе надіслати квитанцію ще раз — без нового
                          замовлення.
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={rejectOrder}
                            disabled={busy === 'reject'}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-sold px-3 py-1.5 text-[12px] font-bold text-white transition-all hover:brightness-110 disabled:opacity-60"
                          >
                            {busy === 'reject' ? (
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                            ) : null}
                            Відхилити оплату
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejecting(false)
                              setReason('')
                            }}
                            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-text-muted transition-colors hover:border-text/30 hover:text-text"
                          >
                            Закрити
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="rounded-lg border border-line bg-bg/60 px-3 py-2 text-[11px] leading-relaxed text-text-muted">
                    {String(order.status) === 'paid'
                      ? 'Оплату вже підтверджено — тариф активовано. Пакет не можна нарахувати вдруге.'
                      : String(order.status) === 'awaiting_payment'
                        ? 'Квитанції ще немає: покупець не надіслав підтвердження переказу.'
                        : String(order.status) === 'cancelled'
                          ? 'Замовлення скасовано — нічого не списано.'
                          : 'Рішення за цим замовленням уже ухвалено.'}
                  </p>
                )}
              </div>

              {/* ── Closing an invoice that will not be paid ─────────────── */}
              {canCancel && (
                <div className="mt-2.5 border-t border-line pt-2">
                  {!cancelling ? (
                    <button
                      type="button"
                      onClick={() => setCancelling(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-sold/30 hover:text-sold"
                    >
                      <AdminIcon paths={['M18 6 6 18', 'M6 6l12 12']} className="h-3.5 w-3.5" />
                      Скасувати замовлення
                    </button>
                  ) : (
                    <div className="rounded-lg border border-line bg-bg/60 p-2.5">
                      <p className="text-[11px] font-bold text-text">
                        Закрити замовлення {orderNumberLabel(order)}?
                      </p>
                      <p className="mt-0.5 text-[10px] leading-snug text-text-muted">
                        Нічого не списано й не нараховано. Покупець отримає повідомлення з причиною та створить нове
                        замовлення, якщо захоче купити пакет.
                      </p>
                      <label className="mt-2 block">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                          Причина (необов’язково)
                        </span>
                        <input
                          type="text"
                          value={cancelReason}
                          onChange={(event) => setCancelReason(event.target.value)}
                          placeholder="Наприклад: покупець не переказав кошти"
                          className={`${INPUT_SM} mt-1 text-[12px]`}
                        />
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={cancelOrder}
                          disabled={busy === 'cancel'}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-sold/40 bg-surface px-3 py-1.5 text-[12px] font-bold text-sold transition-colors hover:bg-sold/5 disabled:opacity-60"
                        >
                          {busy === 'cancel' ? (
                            <span className="h-3 w-3 animate-spin rounded-full border-2 border-sold/30 border-t-sold" />
                          ) : null}
                          Скасувати замовлення
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelling(false)
                            setCancelReason('')
                          }}
                          className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[12px] font-semibold text-text-muted transition-colors hover:border-text/30 hover:text-text"
                        >
                          Назад
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* What happened to this order, step by step — the server's own
                  journal, printed as it was written. */}
              <OrderTimeline events={events} />
            </div>
          )}
        </section>
      </div>
        </>
      )}

      {/* The receipt, opened large — over the whole panel, whatever screen the
          order list is on. It is portalled to <body> so the compact stack of the
          side column can never shift or clip it. */}
      {viewerOpen &&
        order &&
        receipt &&
        createPortal(
          <ReceiptViewer order={order} receipt={receipt} onClose={() => setViewerOpen(false)} />,
          document.body,
        )}
    </div>
  )
}
