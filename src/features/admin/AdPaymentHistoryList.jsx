import StatusChip from '../../components/ui/StatusChip.jsx'
import {
  AD_PAYMENT_STATUSES,
  adPaymentStatusLabel,
  adPaymentStatusTone,
} from '../../lib/adsPayments.js'

// ── ОПЛАТА РЕКЛАМИ: усе, що з нею було ────────────────────────────────────
//
// Той самий журнал, що його читає власник на картці платежу: рядки складені на
// сервері (`adPaymentHistory()` у src/lib/adsPayments.js) з трьох джерел —
// журналу цього розділу, історії самого замовлення й рішення власника за
// картковою оплатою. Тут немає ні розрахунків, ні другого списку: компонент
// лише малює те, що прийшло, тому історія не може розійтися з базою.
//
// НАЙНОВІШЕ ЗВЕРХУ. Кожен рядок — час, що сталося, хто це зробив і причина,
// якщо власник її написав. Стан платежу показуємо пігулкою лише тоді, коли це
// справді стан платежу: у журналі трапляються й стани розміщення («показ
// призупинено»), і їх пігулкою оплати називати не можна.
//
// Вісь прокручується всередині себе (`max-h-*` + `overflow-y-auto`), тому
// довгий журнал не розтягує ні картку, ні телефонний екран.

const isPaymentStatus = (value) => AD_PAYMENT_STATUSES.includes(String(value || ''))

export default function AdPaymentHistoryList({
  events = [],
  empty = 'Записів ще немає — журнал почнеться з першої дії.',
  heightClass = 'max-h-64',
}) {
  const list = Array.isArray(events) ? events : []

  if (!list.length) {
    return (
      <p className="px-2.5 py-2 text-[11.5px] leading-relaxed text-text-muted">{empty}</p>
    )
  }

  return (
    <ol className={`${heightClass} space-y-0 overflow-y-auto px-2.5 py-1.5`}>
      {list.map((event, index) => (
        <li
          key={event.id || `${event.at}-${index}`}
          className="relative border-l border-line pb-2 pl-3 last:border-l-transparent last:pb-0"
        >
          <span
            aria-hidden="true"
            className="absolute -left-[3.5px] top-1 h-1.5 w-1.5 rounded-full bg-primary/70"
          />
          <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11.5px] leading-snug text-text">
            <span className="font-bold">{event.label}</span>
            {isPaymentStatus(event.status) ? (
              <StatusChip tone={adPaymentStatusTone(event.status)}>
                {adPaymentStatusLabel(event.status)}
              </StatusChip>
            ) : null}
            <span className="text-[10px] text-text-muted">({event.actorLabel})</span>
          </p>
          <p className="mt-0.5 text-[10.5px] tabular-nums leading-snug text-text-muted">
            {event.atLabel || '—'}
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
