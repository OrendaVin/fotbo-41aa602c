import { Link } from 'react-router-dom'
import { groupCardNumber } from '../../lib/clipboard.js'
import { productMedia } from '../../lib/media.js'
import { money } from '../../lib/wallet.js'
import { RECEIPT_ACCEPT, RECEIPT_MAX_LABEL } from '../../lib/orderStatus.js'
import { coversBalance, shortfallFor } from '../../lib/payments.js'
import { expiryLabel } from '../promotion/promotionPlans.js'
import { durationLabel } from '../../lib/promotions.js'
import CopyField from '../../components/ui/CopyField.jsx'
import { PromoNote } from '../../components/ui/PromoPrice.jsx'
import { purposeOf, safeTerm, serviceLabelOf, serviceSnapshotOf, termOf } from './serviceCheckout.js'

// «Оплата послуги» — the receipt the seller is handed after choosing a paid
// service for their listing.
//
// It is drawn as a bank document, not as a shop card: a narrow paper slip with
// two perforated tear-lines, small brass field labels ABOVE every value, a
// dashed rule where the slip would be torn off, and one green button anchored
// at the bottom edge. The amount, the purpose and the card are the whole point,
// so they are the loudest things on it.
//
// The slip has five states, and every one of them is read from the server:
//   ready     — priced, requisites printed, nothing recorded yet;
//   created   — the request exists, its code is needed in the comment;
//   claimed   — the buyer said «Я переказав(ла)», the owner checks the bank;
//   cancelled — the buyer withdrew it, no money moved;
//   paid      — the balance covered it and the row is already running.
//
// It holds no data of its own: the page owns the state, this file only prints
// it. Every button is a real action or is not rendered at all.

function TearLine() {
  return (
    <div className="relative my-4 flex items-center" aria-hidden="true">
      <span className="flex-1 border-t border-dashed border-line" />
      <span className="absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border border-line bg-bg" />
      <span className="absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border border-line bg-bg" />
    </div>
  )
}

function SectionLabel({ children }) {
  return (
    <p className="font-sans text-[10px] font-bold uppercase tracking-[0.18em] text-text-muted">
      {children}
    </p>
  )
}

function Row({ label, value, tone = 'default' }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="font-sans text-[12px] text-text-muted">{label}</dt>
      <dd
        className={
          tone === 'amount'
            ? 'font-serif text-[21px] font-semibold tabular-nums text-buy'
            : tone === 'struck'
              ? 'text-right font-sans text-[13px] font-semibold tabular-nums text-text-muted/70 line-through decoration-text-muted/50'
              : tone === 'saving'
                ? 'text-right font-sans text-[13px] font-bold tabular-nums text-buy'
                : 'text-right font-sans text-[13px] font-bold text-text'
        }
      >
        {value}
      </dd>
    </div>
  )
}

function CheckMark({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  )
}

/** The listing the service is bought for: its photo, its name, and the green
 *  «Обрано» mark that says this is the one. */
function ChosenListing({ listing, service }) {
  const cover = productMedia(listing)[0]
  const title = listing?.name || service?.productTitle || 'Ваше оголошення'

  return (
    <div className="mt-4 flex items-center gap-3 rounded-xl border border-line bg-bg/70 p-2.5">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-line bg-bg">
        {cover?.type === 'image' && cover.url ? (
          <img
            src={cover.url}
            alt={title}
            width={cover.width || 640}
            height={cover.height || 640}
            style={{ backgroundColor: cover.avgColor || undefined }}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="grid h-full w-full place-items-center font-serif text-lg font-extrabold text-primary">
            {title.slice(0, 1).toUpperCase()}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
          {serviceLabelOf(service)}
        </p>
        <p className="mt-0.5 line-clamp-2 font-sans text-[13px] font-bold leading-snug text-text">
          {title}
        </p>
      </div>

      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-buy/35 bg-buy/10 px-2.5 py-1 font-sans text-[10px] font-extrabold uppercase tracking-[0.1em] text-buy">
        <CheckMark size={10} />
        Обрано
      </span>
    </div>
  )
}

/** «Сплатити з балансу» — the shortest way to own the row.
 *
 *  The balance is instant: no transfer, no code, no waiting for the owner to
 *  check the bank. It is therefore offered BEFORE the transfer, and it stays
 *  offered even after a transfer request was opened — pressing it closes that
 *  request and pays once, from the balance. When the money on the account is
 *  short, the panel does not disappear: it says by how much, so the reason the
 *  transfer is the only way left is visible instead of mysterious.
 */
function BalanceOption({ amount, balance, loading = false, busy = false, onPay, afterTransfer = false }) {
  const price = Math.max(0, Math.round(Number(amount) || 0))
  const available = Math.max(0, Math.round(Number(balance) || 0))
  const enough = coversBalance(available, price) && price > 0
  const missing = shortfallFor(available, price)

  if (!enough && !afterTransfer) return null

  return (
    <div
      className={`mt-3 rounded-xl border px-3.5 py-3 ${
        enough ? 'border-buy/35 bg-buy/[0.06]' : 'border-line bg-bg/70'
      }`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <p className="font-sans text-[10px] font-bold uppercase tracking-[0.16em] text-buy">
          Баланс акаунта
        </p>
        <p className="font-sans text-[12px] font-bold tabular-nums text-text">
          {loading ? 'перевіряємо…' : money(available)}
        </p>
      </div>

      <p className="mt-1 font-sans text-[12px] leading-snug text-text-muted">
        {enough
          ? afterTransfer
            ? 'Кошти на балансі є — оплатіть одразу, і заявку на переказ буде закрито. Гроші спишуться один раз.'
            : 'Гроші спишуться одразу — без переказу й очікування підтвердження.'
          : `На балансі ${money(available)} — не вистачає ${money(missing)}. Доплатіть переказом нижче або поповніть баланс.`}
      </p>

      {enough ? (
        <button
          type="button"
          onClick={onPay}
          disabled={busy || loading}
          className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-[13px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {busy ? 'Списуємо…' : `Сплатити з балансу ${money(price)}`}
        </button>
      ) : (
        <Link
          to="/account/payments"
          className="mt-2 inline-flex w-full items-center justify-center rounded-lg border border-line px-4 py-2.5 font-sans text-[12px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
        >
          Поповнити баланс
        </Link>
      )}
    </div>
  )
}

/** Where the proof of the transfer is attached. The file goes to the server at
 *  once, so what the buyer attached is what the owner will open.
 *
 *  The formats are the SITE's (JPG, JPEG, PNG or PDF up to 10 MB — the same list
 *  the server checks the bytes against), and a slip that is already attached can
 *  be opened from here: a seller who wants to see what they sent yesterday must
 *  not have to guess whether it arrived. */
function ReceiptUpload({ receiptUrl, uploading, uploadError, onUpload }) {
  return (
    <div className="rounded-xl border border-line bg-bg/70 px-3.5 py-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <SectionLabel>Квитанція про оплату</SectionLabel>
        <span className="font-sans text-[9.5px] font-semibold uppercase tracking-[0.06em] text-text-muted/80">
          JPG · PNG · PDF — до {RECEIPT_MAX_LABEL}
        </span>
      </div>

      {receiptUrl ? (
        <div className="mt-1.5 flex items-center justify-between gap-3">
          <a
            href={receiptUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 font-sans text-[12px] font-bold text-buy transition-opacity hover:opacity-80"
          >
            <CheckMark size={12} />
            Квитанцію додано · переглянути
          </a>
          <label className="shrink-0 cursor-pointer font-sans text-[11px] font-bold text-text-muted transition-colors hover:text-primary">
            Замінити
            <input
              type="file"
              accept={RECEIPT_ACCEPT}
              className="sr-only"
              disabled={uploading}
              onChange={(event) => onUpload?.(event.target.files?.[0] || null)}
            />
          </label>
        </div>
      ) : (
        <label
          className={`mt-1.5 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-surface px-3 py-2.5 font-sans text-[12px] font-semibold transition-colors ${
            uploading
              ? 'cursor-wait text-text-muted'
              : 'text-text-muted hover:border-primary/50 hover:text-primary'
          }`}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <path d="M17 8l-5-5-5 5" />
            <path d="M12 3v12" />
          </svg>
          {uploading ? 'Завантажуємо…' : 'Прикріпити квитанцію'}
          <input
            type="file"
            accept={RECEIPT_ACCEPT}
            className="sr-only"
            disabled={uploading}
            onChange={(event) => onUpload?.(event.target.files?.[0] || null)}
          />
        </label>
      )}

      <p className="mt-1.5 font-sans text-[10px] leading-snug text-text-muted">
        Фото чека або PDF. Так власник швидше знайде ваш переказ — але й без квитанції заявку
        можна надіслати.
      </p>

      {uploadError ? (
        <p className="mt-1 font-sans text-[11px] leading-snug text-sold">{uploadError}</p>
      ) : null}
    </div>
  )
}

export default function ServiceCheckoutReceipt({
  service,
  card,
  listing,
  brand = 'Market',
  request = null,
  paid = null,
  termDays = 0,
  phase = 'ready',
  busy = false,
  error = '',
  uploading = false,
  uploadError = '',
  receiptUrl = '',
  balance = 0,
  walletLoading = false,
  promo = null,
  doneTo = '/account?tab=listings',
  onPay,
  onClaim,
  onCancel,
  onRestart,
  onUploadReceipt,
  onPayFromBalance,
}) {
  if (!service) return null

  // The amount is the server's number — the request's own once it exists.
  const amount = Number(request?.amount ?? service.amount) || 0
  // What was actually bought and how it was actually paid. A paid row names its
  // storey (VIP / ТОП); an older plan placement has no storey at all, so calling
  // it VIP would be untrue. And money either left the BALANCE or arrived by a
  // transfer the owner confirmed: the receipt says which, and never claims a
  // debit that did not happen.
  const paidTier = String(paid?.tier || '').toLowerCase()
  const paidRowLabel = paidTier === 'top' ? 'ТОП' : paidTier === 'vip' ? 'VIP' : ''
  const paidFromBalance = String(paid?.paymentMethod || paid?.paidFrom || 'balance') === 'balance'
  const purpose = purposeOf(service, brand)
  const cardNumber = String(card?.cardNumber || request?.cardNumber || '')
  const holder = card?.cardHolder || request?.cardHolder || brand
  // The length printed on the slip. The request's own term wins: a seller who
  // bought «VIP, 30 днів» and reloaded an address without `?days=` must read 30
  // днів, not the row's default. Then the address's term, then the quote's.
  const shownDays =
    safeTerm(request?.days) ||
    safeTerm(request?.durationDays) ||
    safeTerm(termDays) ||
    termOf(service)
  const termLabel = shownDays > 0 ? durationLabel(shownDays) : '—'
  // The balance goes first: it needs no transfer and no confirmation. It is
  // offered while the service is unpaid — including when a transfer request was
  // already opened, because those two doors are never walked at once.
  const balanceDoor = phase === 'ready' || phase === 'created'
  const canPayFromBalance = balanceDoor && Number(balance) >= amount && amount > 0
  // The owner may close card transfers altogether. Then the remarks are still
  // worth reading, but a green button would lead to a transfer nobody collects.
  const transfersClosed = card?.enabled === false
  // What the purchase is, kept in one place: the order number it got, the way it
  // is paid and how it stands. «Послуга», «Термін» and the amounts are already
  // printed above, so only these three are added.
  const snapshotRows = serviceSnapshotOf(service, { request, paid }).filter((row) =>
    ['Замовлення', 'Спосіб оплати', 'Стан оплати'].includes(row.label)
  )

  return (
    <article className="mx-auto w-full max-w-xl">
      <div className="overflow-hidden rounded-2xl border border-line bg-surface card-lit">
        {/* ── The head of the slip ─────────────────────────────────────── */}
        <div className="px-5 pt-6 sm:px-7">
          <p className="font-sans text-[10px] font-bold uppercase tracking-[0.24em] text-primary">
            Реклама об’явлення
          </p>
          <h1 className="mt-1.5 font-serif text-xl font-extrabold leading-tight text-text sm:text-2xl">
            Оплата послуги · {brand}
          </h1>

          <ChosenListing listing={listing} service={service} />
        </div>

        <TearLine />

        {/* ── What is bought ───────────────────────────────────────────── */}
        <div className="px-5 sm:px-7">
          <dl className="divide-y divide-line">
            <Row label="Послуга" value={serviceLabelOf(service)} />
            <Row label="Термін" value={termLabel} />
            {/* A campaign that is running: the price list's amount struck
                through, the sum that is charged, what it saves and the moment
                the deal ends — all of it from the server's own quote. */}
            {promo && promo.saving > 0 ? (
              <>
                <Row label="Звичайна ціна" value={money(promo.basePrice)} tone="struck" />
                <Row label="Ціна за акцією" value={money(amount)} tone="saving" />
                <Row label="Економія" value={`−${money(promo.saving)}`} tone="saving" />
                <Row label="До сплати" value={money(amount)} tone="amount" />
              </>
            ) : (
              <Row label="До сплати" value={money(amount)} tone="amount" />
            )}
          </dl>
          {promo && promo.saving > 0 ? (
            <PromoNote
              title={promo.title}
              endsLabel={promo.endsLabel}
              saving={promo.saving}
              className="mt-1"
            />
          ) : null}
        </div>

        <TearLine />

        {/* ── The purpose and the requisites ───────────────────────────── */}
        <div className="space-y-2.5 px-5 sm:px-7">
          <SectionLabel>Призначення платежу</SectionLabel>
          <CopyField label="Призначення платежу" value={purpose} />
          {request?.reference ? (
            <CopyField
              label="Код заявки — у коментар до переказу"
              value={request.reference}
              hint="Саме цей код дає змогу знайти ваш переказ"
            />
          ) : null}

          <div className="pt-1">
            <SectionLabel>Реквізити для оплати</SectionLabel>
          </div>
          <CopyField
            label="Номер картки"
            value={cardNumber.replace(/\s+/g, '')}
            display={groupCardNumber(cardNumber)}
          />
          <CopyField label="Отримувач" value={holder} mono={false} />
          {card?.iban ? <CopyField label="IBAN" value={card.iban} /> : null}
        </div>

        {/* The order this purchase got: its number, the way it is paid and how
            it stands. It appears the moment the purchase exists, so a seller
            who comes back tomorrow reads the same picture instead of guessing
            which request was theirs. */}
        {request || paid ? (
          <>
            <TearLine />
            <div className="px-5 sm:px-7">
              <SectionLabel>Деталі замовлення</SectionLabel>
              <dl className="mt-1 divide-y divide-line">
                {snapshotRows.map((row) => (
                  <Row
                    key={row.label}
                    label={row.label}
                    value={
                      row.mono ? (
                        <span className="font-mono">{row.value}</span>
                      ) : (
                        row.value
                      )
                    }
                  />
                ))}
              </dl>
            </div>
          </>
        ) : null}

        <TearLine />

        {/* ── What to do next ─────────────────────────────────────────── */}
        <div className="px-5 pb-6 sm:px-7">
          {error ? (
            <p className="mb-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] leading-snug text-sold">
              {error}
            </p>
          ) : null}

          {phase === 'paid' ? (
            <div>
              <div className="flex items-start gap-3 rounded-xl border border-buy/30 bg-buy/10 p-3.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-buy text-white">
                  <CheckMark size={15} />
                </span>
                <div className="min-w-0">
                  <p className="font-sans text-sm font-bold text-text">
                    {paidRowLabel
                      ? `Оплачено — оголошення вже в ряді ${paidRowLabel}`
                      : 'Оплачено — просування вже діє'}
                  </p>
                  <p className="mt-1 font-sans text-[12px] leading-snug text-text-muted">
                    {termLabel} · діє до {expiryLabel(paid?.endAt)}
                  </p>
                  <p className="mt-1 font-sans text-[12px] font-bold text-buy">
                    {paidFromBalance
                      ? `Списано з балансу ${money(paid?.price ?? amount)} · залишок ${money(balance)}`
                      : `Оплачено переказом ${money(paid?.price ?? amount)}`}
                  </p>
                </div>
              </div>

              <Link
                to={doneTo}
                className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
              >
                До моїх товарів
              </Link>
            </div>
          ) : phase === 'claimed' ? (
            <div>
              <div className="flex items-start gap-3 rounded-xl border border-buy/30 bg-buy/10 p-3.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-buy text-white">
                  <CheckMark size={15} />
                </span>
                <div className="min-w-0">
                  <p className="font-sans text-sm font-bold text-text">
                    Оплату надіслано на перевірку
                  </p>
                  <p className="mt-1 font-sans text-[12px] leading-snug text-text-muted">
                    Заявка {request?.reference || ''} на {money(amount)}. Ми перевіримо
                    надходження — зазвичай це кілька годин у робочий час. Ряд увімкнеться одразу
                    після підтвердження.
                  </p>
                  {/* The slip that was sent with this request — visible, so the
                      buyer knows the owner has the proof and not just a code. */}
                  {receiptUrl ? (
                    <a
                      href={receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1.5 font-sans text-[11.5px] font-bold text-buy transition-opacity hover:opacity-80"
                    >
                      <CheckMark size={11} />
                      Надіслана квитанція · переглянути
                    </a>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Link
                  to="/account/payments"
                  className="inline-flex flex-1 items-center justify-center rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
                >
                  Мої платежі
                </Link>
                <Link
                  to={doneTo}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-line px-4 py-3 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                >
                  До моїх товарів
                </Link>
              </div>
            </div>
          ) : phase === 'cancelled' ? (
            <div>
              <p className="rounded-xl border border-line bg-bg/70 px-3.5 py-3 font-sans text-[12px] leading-snug text-text-muted">
                Заявку скасовано — гроші не списувались, оголошення лишилось у звичайному
                режимі. Можна створити нову заявку в будь-який момент.
              </p>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={onRestart}
                  className="inline-flex flex-1 items-center justify-center rounded-lg bg-buy px-4 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99]"
                >
                  Створити нову заявку
                </button>
                <Link
                  to={doneTo}
                  className="inline-flex flex-1 items-center justify-center rounded-lg border border-line px-4 py-3 font-sans text-sm font-semibold text-text transition-colors hover:border-primary/50 hover:text-primary"
                >
                  До моїх товарів
                </Link>
              </div>
            </div>
          ) : phase === 'created' ? (
            <div>
              <p className="mb-3 font-sans text-[12px] leading-relaxed text-text-muted">
                Перекажіть <span className="font-bold text-text">{money(amount)}</span> на картку
                вище й обов’язково вкажіть код{' '}
                <span className="font-mono font-bold text-text">{request?.reference || ''}</span> у
                коментарі. Потім натисніть «Я переказав(ла)» — і ми перевіримо надходження.
              </p>

              {/* The balance is still the shorter way while the transfer has not
                  been claimed: paying from it closes this request in the same
                  step, so the service is never paid twice. */}
              <BalanceOption
                amount={amount}
                balance={balance}
                loading={walletLoading}
                busy={busy}
                onPay={onPayFromBalance}
                afterTransfer
              />

              <div className="mt-2.5 space-y-2.5">
                <ReceiptUpload
                  receiptUrl={receiptUrl}
                  uploading={uploading}
                  uploadError={uploadError}
                  onUpload={onUploadReceipt}
                />

                <button
                  type="button"
                  onClick={onClaim}
                  disabled={busy || uploading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? 'Надсилаємо…' : 'Я переказав(ла)'}
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={busy}
                  className="w-full rounded-lg border border-line px-4 py-2.5 font-sans text-[13px] font-semibold text-text-muted transition-colors hover:border-sold/40 hover:text-sold disabled:opacity-60"
                >
                  Скасувати заявку
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="font-sans text-[12px] leading-relaxed text-text-muted">
                Натисніть «Оплатити» — ми створимо заявку з кодом для коментаря. Далі перекажіть
                суму на картку, прикріпіть квитанцію й підтвердьте переказ. Оголошення підніметься
                в обраний ряд після перевірки оплати.
              </p>

              <BalanceOption
                amount={amount}
                balance={balance}
                loading={walletLoading}
                busy={busy}
                onPay={onPayFromBalance}
              />

              {transfersClosed ? (
                <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3 py-2 font-sans text-[12px] leading-snug text-sold">
                  Перекази на картку тимчасово закриті — оплатити послугу зараз неможливо.
                  {canPayFromBalance ? ' Скористайтеся балансом або спробуйте пізніше.' : ' Спробуйте пізніше.'}
                </p>
              ) : null}

              <button
                type="button"
                onClick={onPay}
                disabled={busy || amount <= 0 || transfersClosed}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-4 py-3.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? 'Готуємо заявку…' : `Оплатити ${money(amount)}`}
              </button>
              <Link
                to={doneTo}
                className="mt-2 block w-full rounded-lg border border-line px-4 py-2.5 text-center font-sans text-[13px] font-semibold text-text-muted transition-colors hover:border-primary/50 hover:text-primary"
              >
                Скасувати
              </Link>
            </div>
          )}
        </div>
      </div>

      <p className="mx-auto mt-3 max-w-md text-center font-sans text-[10px] leading-relaxed text-text-muted">
        Оплату підтверджує власник сайту вручну — сайт не бачить банківської виписки. Дані картки
        сайт не зберігає.
      </p>
    </article>
  )
}
