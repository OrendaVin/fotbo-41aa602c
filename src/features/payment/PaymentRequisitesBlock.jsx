import CopyField from '../../components/ui/CopyField.jsx'
import { groupCardNumber } from '../../lib/clipboard.js'
import { hryvnia, paymentRouteLabel, paymentSettingsState } from '../../lib/tariffs.js'

// «Реквізити для оплати» — where the money of a tariff goes.
//
// The owner edits every line of it in the panel («Реквізити»), so this block
// never hardcodes a card, a name or an instruction: it prints what the server
// answered. One row per detail, each with its own copy button — a buyer who has
// to retype 16 digits into a bank app makes mistakes, and a mistaken transfer is
// a payment the owner can never match.
//
// When the owner has not filled a card/IBAN and a recipient yet, the block says
// so plainly instead of printing an empty field nobody can pay to.
//
// AND WHEN THE OWNER STOPS TAKING MONEY (`closed`), the block prints the sentence
// and NOTHING ELSE: no card, no bank, no recipient — not even masked. Advertising
// payment has such a switch («Банерна реклама» → «Налаштування оплати реклами»),
// and the buyer's page passes it in. A tariff invoice never does, so it behaves
// exactly as before.

/** «UA12 3456 7890 1234 5678 9012 3456 7» — an IBAN the eye can check. */
function groupIban(value) {
  const raw = String(value || '').replace(/\s+/g, '').toUpperCase()
  return raw.replace(/(.{4})/g, '$1 ').trim()
}

/** «Сервіс · MARKET.COM.UA» — whose advertising this money buys. */
function ServiceLine({ name }) {
  if (!name) return null
  return (
    <p className="flex items-center gap-1.5 font-sans text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
      <span aria-hidden="true" className="h-1 w-1 shrink-0 rounded-full bg-primary" />
      <span className="min-w-0 break-words">Сервіс · {name}</span>
    </p>
  )
}

function SectionHead({ title, badge = '', amount = 0, pending = true }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-1.5 border-b border-line px-3 py-2">
      <h2 className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
        {title}
      </h2>
      <div className="flex flex-wrap items-center gap-1.5">
        {badge ? (
          <span className="rounded-full border border-line bg-bg px-2 py-0.5 font-sans text-[10px] font-bold text-text-muted">
            {badge}
          </span>
        ) : null}
        {/* The sum sits in the header of the block that is actually paid to —
            so the number and the card it belongs to are never apart. */}
        {amount > 0 ? (
          <span className="rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 font-sans text-[10px] font-extrabold tabular-nums text-price">
            {pending ? 'До сплати' : 'Сума переказу'} {hryvnia(amount)}
          </span>
        ) : null}
      </div>
    </header>
  )
}

export default function PaymentRequisitesBlock({
  settings = null,
  amount = 0,
  pending = true,
  // The owner's switch. `true` means «гроші зараз не приймають»: the block then
  // prints the sentence instead of the card — see the comment at the top of this
  // file. Callers that never pass it (a tariff invoice) keep the old behaviour.
  closed = false,
  notice = '',
  closedHint = '',
  // The NAME OF THE SERVICE the money is paid for — «MARKET.COM.UA». Deliberately
  // a separate prop from `recipientName`: the service has a name the buyer
  // recognises, and the card has the name its bank printed on it, and a payment
  // page that showed one in place of the other would make the buyer doubt the
  // transfer. A tariff invoice passes nothing here and reads exactly as before.
  serviceName = '',
  className = '',
}) {
  const state = paymentSettingsState(settings)

  const cardDigits = String(settings?.cardNumber || '').replace(/\s+/g, '')
  const recipient = String(settings?.recipientName || '').trim()
  const iban = String(settings?.iban || '').replace(/\s+/g, '')
  const bank = String(settings?.bankName || '').trim()
  const steps = String(settings?.instructions || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  if (closed) {
    return (
      <section className={`overflow-hidden rounded-xl border border-line bg-surface card-lit ${className}`}>
        <SectionHead title="Реквізити для оплати" badge="Прийом зупинено" amount={amount} pending={pending} />

        <div className="space-y-1.5 p-3">
          <ServiceLine name={serviceName} />
          <p
            role="status"
            className="rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold break-words"
          >
            {notice ||
              'Прийом оплати реклами тимчасово зупинено. Нові замовлення зараз не приймаються — напишіть нам, і ми підкажемо, коли оплата відкриється знову.'}
          </p>

          {closedHint ? (
            <p className="px-0.5 font-sans text-[11.5px] leading-snug text-text-muted break-words">
              {closedHint}
            </p>
          ) : null}

          {/* No card, no bank, no recipient — not even masked. Nothing on this
              screen may be copied into a banking app while the owner is not
              taking money. */}
          <p className="px-0.5 font-sans text-[10.5px] leading-snug text-text-muted">
            {!pending
              ? 'Переказ уже надіслано на перевірку — реквізити повернуться на цю сторінку, щойно власник відновить прийом оплати.'
              : amount > 0
                ? `Сума замовлення ${hryvnia(amount)} не змінюється — переказ робиться тоді, коли оплату відкриють знову.`
                : 'Переказ робиться тоді, коли оплату відкриють знову.'}
          </p>
        </div>
      </section>
    )
  }

  return (
    <section className={`overflow-hidden rounded-xl border border-line bg-surface card-lit ${className}`}>
      <SectionHead
        title="Реквізити для оплати"
        badge={paymentRouteLabel(settings)}
        amount={amount}
        pending={pending}
      />

      <div className="space-y-1.5 p-3">
        <ServiceLine name={serviceName} />
        {!state.ready ? (
          <p className="rounded-lg border border-sold/30 bg-sold/10 px-2.5 py-2 font-sans text-[11.5px] leading-snug text-sold break-words">
            Власник сайту ще не заповнив реквізити ({state.missing.join(', ')}). Сторінку можна
            відкрити пізніше — щойно реквізити з’являться, оплата стане доступною.
          </p>
        ) : null}

        {cardDigits ? (
          <CopyField
            variant="row"
            label="Номер картки"
            value={cardDigits}
            display={groupCardNumber(cardDigits)}
          />
        ) : null}

        {recipient ? (
          <CopyField variant="row" label="Отримувач" value={recipient} mono={false} />
        ) : null}

        {iban ? (
          <CopyField variant="row" label="IBAN" value={iban} display={groupIban(iban)} />
        ) : null}

        {bank ? <CopyField variant="row" label="Банк" value={bank} mono={false} /> : null}

        {steps.length ? (
          <div className="rounded-lg border border-line bg-bg/60 px-2.5 py-2">
            <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.16em] text-primary">
              Як переказати
            </p>
            <ol className="mt-1 space-y-0.5 pl-4 font-sans text-[11.5px] leading-snug text-text-muted break-words">
              {steps.map((line, index) => (
                <li key={`${index}-${line.slice(0, 12)}`} className="list-decimal">
                  {line.replace(/^\d+[.)]\s*/, '')}
                </li>
              ))}
            </ol>
            {amount > 0 ? (
              <p className="mt-1.5 border-t border-line pt-1.5 font-sans text-[11.5px] leading-snug text-text">
                {pending ? (
                  <>
                    Перекажіть рівно{' '}
                    <span className="font-extrabold tabular-nums text-price">
                      {amount.toLocaleString('uk-UA')} ₴
                    </span>{' '}
                    і вкажіть призначення платежу — так переказ знайдуть одразу.
                  </>
                ) : (
                  <>
                    Переказ на{' '}
                    <span className="font-extrabold tabular-nums text-price">
                      {amount.toLocaleString('uk-UA')} ₴
                    </span>{' '}
                    уже надіслано на перевірку. Реквізити залишені, щоб звірити переказ у виписці.
                  </>
                )}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}
