import { useCallback, useEffect, useMemo, useState } from 'react'
import StatusChip from '../../components/ui/StatusChip.jsx'
import ProductBannerPreview from './ProductBannerPreview.jsx'
import { AdminIcon, plural } from './adminNav.js'
import {
  normalizeBuyerEmail,
  normalizeBuyerName,
  phoneTelHref,
  phoneText,
} from '../../lib/contactForm.js'
import { fetchAdOrder, fetchBannerReceiptBlob, runAdOrderAction } from '../../services/bannerOrdersApi.js'

// ── ОДНЕ РЕКЛАМНЕ ЗАМОВЛЕННЯ, ВІДКРИТЕ ПОВНІСТЮ ────────────────────────────
//
// Черга в панелі (AdsOrdersPanel.jsx) показує рядок; цей діалог показує все, що
// за рядком стоїть: обидва макети банера, посилання, квитанцію, гроші й обидва
// стани — грошей і розміщення — та журнал, який жодна дія не переписує.
//
// ЗВІДКИ БЕРУТЬСЯ ДАНІ. Тільки з сервера: GET /api/admin/ad-orders/:id віддає
// замовлення, його журнал і СПИСОК ДОЗВОЛЕНИХ ДІЙ (src/lib/adOrderStatus.js).
// Тому кнопка тут не може суперечити серверу: якщо дії немає у списку, її немає
// й на екрані, а спроба надіслати заборонене повертається тим самим текстом,
// що його склав би сервер.
//
// ДІЯ = ОДНА ВІДПОВІДЬ. POST …/:id/action виконує дію, дописує рядок журналу й
// повертає і пересунуте замовлення, і свіжу чергу — тому картка оновлюється з
// цієї ж відповіді, без другого запиту й без стану, якого в базі немає.
//
// БЕЗ ОПЛАТИ НІЧОГО НЕ ВМИКАЄТЬСЯ. Єдина дія, що створює банер на сайті, —
// «Підтвердити оплату»; для неоплаченого замовлення сервер не пропонує ні
// призупинення, ні вимкнення, бо показувати ще нічого.

/** Серверна відмова → речення, яке читає власник, а не «POST … 400». */
export function friendlyError(err) {
  const message = String(err?.message || '')
  const match = message.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (match) return match[1]
  if (/\(401\)|Unauthorized/i.test(message)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз, щоб керувати замовленнями.'
  }
  if (/Failed to fetch|NetworkError/i.test(message)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return 'Не вдалося виконати дію із замовленням. Спробуйте ще раз.'
}

/** Тон дії (його обирає сервер) → вигляд кнопки. Один головний колір панелі. */
const ACTION_BUTTON = {
  buy: 'bg-primary text-white hover:brightness-110',
  danger: 'border border-danger/30 bg-surface text-danger hover:bg-danger/10',
  warn: 'border border-warn/30 bg-surface text-warn hover:bg-warn/10',
  neutral: 'border border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary',
}

const ACTION_ICON = {
  confirm_payment: ['M20 6 9 17l-5-5'],
  reject: ['M18 6 6 18', 'M6 6l12 12'],
  pause: ['M10 4v16', 'M14 4v16'],
  resume: ['M6 4l14 8-14 8z'],
  disable: ['M18.4 5.6 5.6 18.4', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z'],
}

const CARD = 'rounded-xl border border-line bg-surface'

/** Стан розміщення → стан, який уміє намалювати попередній перегляд банера. */
const PREVIEW_STATUS = {
  none: 'disabled',
  scheduled: 'scheduled',
  active: 'active',
  paused: 'disabled',
  disabled: 'disabled',
  expired: 'expired',
  cancelled: 'disabled',
}

/** Одне речення про те, що цей банер робить на сайті просто зараз. */
function placementSentence(order) {
  switch (order?.placementStatus) {
    case 'active':
      return order.endsAtLabel
        ? `Банер стоїть на сторінках оголошень до ${order.endsAtLabel}. Коли строк закінчиться, він зникне сам.`
        : 'Банер стоїть на сторінках оголошень. Коли оплачений строк закінчиться, він зникне сам.'
    case 'scheduled':
      return order.startsAtLabel
        ? `Оплачено — показ почнеться ${order.startsAtLabel}.`
        : 'Оплачено — показ почнеться за розкладом.'
    case 'paused':
      return 'Показ призупинено: банера на сайті немає, а куплений строк іде.'
    case 'disabled':
      return 'Розміщення вимкнено: банера на сайті немає до кінця купленого строку.'
    case 'expired':
      return 'Термін показу минув — банера на сайті вже немає.'
    case 'cancelled':
      return 'Замовлення закрито — на сайті нічого не показувалось.'
    default:
      return 'Це те, що завантажив покупець. На сайті нічого не з’явиться, доки ви не підтвердите оплату.'
  }
}

// ---------------------------------------------------------------------------
// Маленькі частини
// ---------------------------------------------------------------------------

/** Рядок «підпис — значення»: щільна таблиця фактів картки. */
function Fact({ label, children }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-line/70 px-2.5 py-1.5 last:border-b-0">
      <dt className="shrink-0 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right text-[12px] font-semibold leading-snug text-text">
        {children}
      </dd>
    </div>
  )
}

/**
 * Квитанція покупця, відкрита великою.
 *
 * Файл лежить поза публічною текою, тому його тягне захищений маршрут із
 * токеном панелі (fetchBannerReceiptBlob), і показується вже з blob: картинку
 * можна порівняти із сумою, PDF лягає у внутрішню рамку.
 */
function ReceiptSheet({ order, onClose, onAskConfirm }) {
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const number = order?.orderNumber || ''
  const receipt = order?.receipt || null
  const isImage = receipt?.isImage ?? /^image\//i.test(receipt?.mimeType || '')

  useEffect(() => {
    if (!number) return undefined
    let alive = true
    let created = ''
    setUrl('')
    setError('')

    fetchBannerReceiptBlob(number)
      .then((blob) => {
        if (!alive) return
        created = URL.createObjectURL(blob)
        setUrl(created)
      })
      .catch((err) => {
        if (alive) setError(String(err.message || err))
      })

    return () => {
      alive = false
      if (created) URL.revokeObjectURL(created)
    }
  }, [number])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const name = receipt?.originalName || 'Квитанція'

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Квитанція до замовлення ${number}`}
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-dark/75 p-3 backdrop-blur-sm sm:items-center sm:p-6"
    >
      <button
        type="button"
        aria-label="Закрити перегляд квитанції"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
        <div className="flex items-start gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-text-muted">
              Квитанція покупця
            </p>
            <p className="truncate text-[13px] font-bold text-text">
              Замовлення {number} · {order?.customerName || 'без імені'}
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
              Не вдалося відкрити файл: {error}. Спробуйте ще раз.
            </p>
          ) : !url ? (
            <div className="grid h-48 place-items-center">
              <span className="flex items-center gap-2 text-[12px] text-text-muted">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
                Завантажуємо квитанцію…
              </span>
            </div>
          ) : isImage ? (
            <img
              src={url}
              alt={`Квитанція до замовлення ${number}`}
              className="mx-auto block max-h-[62vh] w-auto max-w-full rounded-lg border border-line bg-surface object-contain"
            />
          ) : (
            <iframe
              src={url}
              title={`Квитанція до замовлення ${number}`}
              className="h-[62vh] w-full rounded-lg border border-line bg-surface"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2.5 sm:px-4">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11px] font-semibold text-text">{name}</span>
            <span className="block text-[10px] text-text-muted">
              {receipt?.uploadedAtLabel || ''}
            </span>
          </span>
          {onAskConfirm ? (
            <button
              type="button"
              onClick={onAskConfirm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-bold text-white transition-all hover:brightness-110"
            >
              <AdminIcon paths={ACTION_ICON.confirm_payment} className="h-3.5 w-3.5" />
              Підтвердити оплату
            </button>
          ) : null}
          {url ? (
            <a
              href={url}
              download={name}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={['M12 3v12', 'M7 11l5 5 5-5', 'M5 21h14']} className="h-3.5 w-3.5" />
              Завантажити
            </a>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  )
}

/** Журнал: найновіше зверху, нічого не переписане. */
function History({ events }) {
  if (!events.length) {
    return (
      <p className="px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted">
        Записів ще немає — журнал почнеться з першої дії.
      </p>
    )
  }

  return (
    <ol className="max-h-52 space-y-1 overflow-y-auto px-1.5 py-1.5">
      {events.map((event, index) => (
        <li
          key={event.id || `${event.at}-${index}`}
          className="rounded-lg px-1.5 py-1 transition-colors hover:bg-bg/70"
        >
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-[11.5px] leading-snug text-text">
            <span className="font-bold">{event.actionLabel}</span>
            <span className="text-[10.5px] text-text-muted">({event.actorLabel})</span>
          </p>
          <p className="mt-0.5 text-[10.5px] leading-snug text-text-muted">
            {event.atLabel}
            {event.fromLabel || event.toLabel ? (
              <>
                {' · '}
                {event.fromLabel || '—'} → {event.toLabel || '—'}
              </>
            ) : null}
          </p>
          {event.note ? (
            <p className="mt-0.5 break-words text-[10.5px] italic leading-snug text-text-muted">
              «{event.note}»
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

// ---------------------------------------------------------------------------
// Діалог
// ---------------------------------------------------------------------------

/**
 * `orderId` — що відкрити; `row` — рядок із черги, щоб шапка не була порожньою
 * перший кадр; `filters` — поточний відбір черги, який сервер повертає разом із
 * відповіддю на дію; `onChanged` — «черга змінилася, ось свіжа відповідь».
 */
export default function AdOrderDetailDialog({
  orderId,
  row = null,
  filters = {},
  initialDetail = null,
  onClose,
  onChanged,
}) {
  const [detail, setDetail] = useState(initialDetail)
  const [loading, setLoading] = useState(!initialDetail)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [pendingId, setPendingId] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [receiptOpen, setReceiptOpen] = useState(false)

  const order = detail?.order || row || null
  const events = detail?.events || []
  const actions = detail?.actions || []

  const load = useCallback(() => {
    if (!orderId) return undefined
    let alive = true
    setLoading(true)
    setError('')
    fetchAdOrder(orderId)
      .then((answer) => {
        if (alive) setDetail(answer)
      })
      .catch((err) => {
        if (alive) setError(friendlyError(err))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [orderId])

  // Картку вже дали ззовні (тест або інший екран) — не питаємо вдруге.
  useEffect(() => {
    if (initialDetail) {
      setLoading(false)
      return
    }
    load()
  }, [load, initialDetail])  // Escape закриває картку, сторінка під нею не прокручується.
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape' && !receiptOpen) onClose()
    }
    window.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [onClose, receiptOpen])

  const pending = useMemo(
    () => actions.find((action) => action.id === pendingId) || null,
    [actions, pendingId],
  )

  const canConfirm = actions.some((action) => action.id === 'confirm_payment')

  async function submit() {
    if (!pending) return
    setBusy(true)
    setActionError('')
    try {
      const answer = await runAdOrderAction(orderId, pending.id, { note, filters })
      const moved = answer?.moved
      if (moved?.order) {
        setDetail((prev) => ({
          ...(prev || {}),
          order: moved.order,
          events: moved.events || [],
          actions: moved.actions || [],
        }))
      }
      setPendingId('')
      setNote('')
      if (moved) onChanged?.(answer, moved)
    } catch (err) {
      setActionError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const number = order?.orderNumber || ''

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Замовлення ${number || 'реклами'}`}
      className="fixed inset-0 z-[60] overflow-y-auto bg-dark/70 p-2 backdrop-blur-sm sm:p-5"
    >
      <button
        type="button"
        aria-label="Закрити картку замовлення"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 mx-auto w-full max-w-4xl overflow-hidden rounded-2xl border border-line bg-surface shadow-lift">
        {/* ── Шапка: номер, покупець і обидва стани ─────────────────────── */}
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line bg-bg/50 px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-text">
                {number || '—'}
              </span>
              {order?.paymentLabel ? (
                <StatusChip tone={order.paymentTone} dot>
                  {order.paymentLabel}
                </StatusChip>
              ) : null}
              {order?.placementLabel ? (
                <StatusChip tone={order.placementTone}>{order.placementLabel}</StatusChip>
              ) : null}
              <StatusChip tone="info">
                {order?.isGuest ? 'Гість' : 'Зареєстрований'}
              </StatusChip>
            </p>
            <p className="mt-1 truncate text-[13px] font-bold text-text">
              {order?.customerName || 'Без імені'}
            </p>
            <p className="truncate text-[11px] text-text-muted">
              {[order?.serviceLabel, order?.termLabel, order?.createdAtLabel]
                .filter(Boolean)
                .join(' · ') || 'Замовлення реклами'}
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
        </header>

        {error ? (
          <div className="px-3 py-3 sm:px-4">
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[12px] leading-relaxed text-danger">
              {error}{' '}
              <button
                type="button"
                onClick={load}
                className="font-bold underline decoration-danger/40 underline-offset-2"
              >
                Спробувати ще раз
              </button>
            </p>
          </div>
        ) : null}

        <div className="grid gap-3 p-3 sm:p-4 lg:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          {/* ── Ліворуч: те, що побачить відвідувач ─────────────────────── */}
          <div className="min-w-0 space-y-2">
            <ProductBannerPreview
              banner={{
                imageDesktopUrl: order?.desktopImageUrl,
                imageMobileUrl: order?.mobileImageUrl,
                linkUrl: order?.targetUrl,
              }}
              status={PREVIEW_STATUS[order?.placementStatus] || 'disabled'}
              statusLabel={order?.placementLabel || ''}
              daysLeft={order?.daysLeft || 0}
              endsAtLabel={order?.endsAtLabel || ''}
            />
            <p className="text-[11px] leading-relaxed text-text-muted">
              {placementSentence(order)}
            </p>

            {/* Квитанція покупця */}
            <div className={`${CARD} px-3 py-2.5`}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                Квитанція покупця
              </p>
              {order?.hasReceipt ? (
                <>
                  <p className="mt-0.5 truncate text-[12px] font-semibold text-text">
                    {order?.receiptFileName || 'Файл прикріплено'}
                  </p>
                  <p className="text-[10.5px] text-text-muted">
                    {order?.receiptUploadedAtLabel || ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => setReceiptOpen(true)}
                    className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                  >
                    <AdminIcon paths={['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z']} className="h-3.5 w-3.5" />
                    Перевірити квитанцію
                  </button>
                </>
              ) : (
                <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-muted">
                  Покупець ще не прикріпив квитанцію. Гроші могли надійти без неї — вирішуйте за
                  випискою банку.
                </p>
              )}
              {order?.claimAtLabel ? (
                <p className="mt-1 text-[10.5px] leading-snug text-text-muted">
                  Покупець позначив оплату {order.claimAtLabel}
                </p>
              ) : null}
            </div>
          </div>

          {/* ── Праворуч: факти, гроші, журнал ──────────────────────────── */}
          <div className="min-w-0 space-y-2.5">
            <dl className={CARD}>
              <Fact label="Послуга">{order?.serviceLabel || 'Реклама'}</Fact>
              <Fact label="Хто замовив">
                {order?.isGuest ? 'Гість без акаунта' : 'Зареєстрований покупець'}
              </Fact>
              {/* Контакти покупця — одним блоком: імʼя, телефон і пошта, з якими
                  він зробив замовлення. Номер і пошта одразу клікабельні, тож
                  власник дзвонить або пише з картки, не шукаючи їх у листах. */}
              <Fact label="Замовник">{normalizeBuyerName(order?.customerName) || '—'}</Fact>
              <Fact label="Телефон">
                {order?.phone ? (
                  <a href={phoneTelHref(order.phone)} className="tabular-nums hover:text-primary">
                    {phoneText(order.phone) || order.phone}
                  </a>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label="Пошта">
                {order?.email ? (
                  <a
                    href={`mailto:${normalizeBuyerEmail(order.email)}`}
                    className="break-all hover:text-primary"
                  >
                    {normalizeBuyerEmail(order.email)}
                  </a>
                ) : (
                  '—'
                )}
              </Fact>
              <Fact label="Строк">{order?.termLabel || '—'}</Fact>
              <Fact label="Ціна за прайсом">{order?.basePriceLabel || '—'}</Fact>
              <Fact label="Знижка">
                {order?.hasDiscount ? (
                  <span className="text-primary">
                    −{order.discountLabel}
                    {order.promotionTitle ? ` · «${order.promotionTitle}»` : ''}
                  </span>
                ) : (
                  'Без знижки'
                )}
              </Fact>
              <Fact label="До сплати">
                <span className="font-serif text-[13px] font-extrabold text-text">
                  {order?.totalPriceLabel || '—'}
                </span>
              </Fact>
              <Fact label="Оформлено">{order?.createdAtLabel || '—'}</Fact>
              <Fact label="Показ від">{order?.startsAtLabel || '—'}</Fact>
              <Fact label="Показ до">
                {order?.endsAtLabel
                  ? `${order.endsAtLabel}${
                      order.placementStatus === 'active' && order.daysLeft
                        ? ` · ${order.daysLeft} ${plural(order.daysLeft, 'день', 'дні', 'днів')}`
                        : ''
                    }`
                  : '—'}
              </Fact>
              {order?.pausedAtLabel ? (
                <Fact label="Призупинено">{order.pausedAtLabel}</Fact>
              ) : null}
              {order?.disabledAtLabel ? (
                <Fact label="Вимкнено">{order.disabledAtLabel}</Fact>
              ) : null}
            </dl>

            {order?.rejectReason ? (
              <p className="rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger">
                <span className="font-bold">Причина відхилення.</span> {order.rejectReason}
              </p>
            ) : null}
            {order?.adminNote && order.adminNote !== order.rejectReason ? (
              <p className="rounded-lg border border-line bg-bg px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted">
                <span className="font-bold text-text">Нотатка.</span> {order.adminNote}
              </p>
            ) : null}

            <div className={CARD}>
              <p className="border-b border-line px-2.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                Що з ним було
              </p>
              {loading && !detail ? (
                <p className="px-2.5 py-2 text-[11.5px] text-text-muted">Читаємо журнал…</p>
              ) : (
                <History events={events} />
              )}
            </div>
          </div>
        </div>

        {/* ── Дії: тільки ті, які сервер дозволяє просто зараз ─────────── */}
        <footer className="border-t border-line bg-bg/50 px-3 py-2.5 sm:px-4">
          {actionError ? (
            <p className="mb-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-2 text-[11.5px] leading-relaxed text-danger">
              {actionError}
            </p>
          ) : null}

          {!actions.length ? (
            <p className="text-[11.5px] leading-relaxed text-text-muted">
              {order?.placementStatus === 'expired'
                ? 'Оплачений строк закінчився. Новий показ — це нове замовлення зі сторінки банера.'
                : order?.placementStatus === 'cancelled'
                  ? 'Замовлення закрито — рішення щодо оплати вже не потрібне.'
                  : loading && !detail
                    ? 'Читаємо замовлення…'
                    : 'Дій немає — за цим замовленням усе вирішено.'}
            </p>
          ) : pending ? (
            <div className="space-y-2">
              <p className="text-[12px] font-semibold leading-relaxed text-text">
                {pending.hint || pending.label}
              </p>
              <label className="block">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                  {pending.noteLabel || 'Коментар'}
                  {pending.needsNote ? ' — обов’язково' : ' — необов’язково'}
                </span>
                <textarea
                  rows={2}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder={
                    pending.needsNote
                      ? 'Покупець побачить цю причину на сторінці замовлення'
                      : 'Коротка нотатка до дії'
                  }
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-[12.5px] text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={submit}
                  disabled={busy || (pending.needsNote && !note.trim())}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-50 ${
                    ACTION_BUTTON[pending.tone] || ACTION_BUTTON.neutral
                  }`}
                >
                  {busy ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : (
                    <AdminIcon
                      paths={ACTION_ICON[pending.id] || ACTION_ICON.confirm_payment}
                      className="h-3.5 w-3.5"
                    />
                  )}
                  Так, {pending.label.toLowerCase()}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingId('')
                    setNote('')
                  }}
                  disabled={busy}
                  className="rounded-lg border border-line bg-surface px-3 py-2 text-[12px] font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
                >
                  Назад
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {actions.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    setPendingId(action.id)
                    setNote('')
                    setActionError('')
                  }}
                  disabled={busy}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[12px] font-bold transition-all active:scale-[.98] disabled:opacity-60 ${
                    ACTION_BUTTON[action.tone] || ACTION_BUTTON.neutral
                  }`}
                >
                  <AdminIcon
                    paths={ACTION_ICON[action.id] || ACTION_ICON.confirm_payment}
                    className="h-3.5 w-3.5"
                  />
                  {action.label}
                </button>
              ))}
              <span className="ml-auto text-[10.5px] leading-snug text-text-muted">
                Суму не редагують: вона з прайсу на момент оформлення.
              </span>
            </div>
          )}
        </footer>
      </div>

      {receiptOpen ? (
        <ReceiptSheet
          order={{ ...order, receipt: detail?.receipt || null }}
          onClose={() => setReceiptOpen(false)}
          onAskConfirm={
            canConfirm
              ? () => {
                  setReceiptOpen(false)
                  setPendingId('confirm_payment')
                  setNote('')
                  setActionError('')
                }
              : null
          }
        />
      ) : null}
    </div>
  )
}
