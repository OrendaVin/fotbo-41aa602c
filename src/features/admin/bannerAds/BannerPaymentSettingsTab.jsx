// «НАЛАШТУВАННЯ ОПЛАТИ РЕКЛАМИ» — the fifth tab of «Банерна реклама».
//
// This is the one screen that owns the money of banner advertising: the card a
// buyer transfers to, whether that card is being accepted today, and the record
// of who changed what and when. It is a TAB inside the section, not a sixth door
// in the sidebar — the section already answers «скільки це коштує і хто
// заплатив», and this answers «куди саме переказати».
//
// FOUR BANDS, ONE SCREEN, COMPACT BY CONSTRUCTION:
//
//   1. ПРИЙОМ ОПЛАТИ   one switch. It calls PATCH on its own, deliberately apart
//                      from the form: a switch tapped while the form is half
//                      filled must not quietly rewrite four fields.
//   2. РЕКВІЗИТИ       the fields the server itself describes (`meta.fields`) —
//                      label, placeholder, limit and hint are never spelled a
//                      second time here. A refusal from the server lands UNDER
//                      the input that caused it (`error.fields`), not in one
//                      faceless red bar.
//   3. ЯК БАЧИТЬ ПОКУПЕЦЬ  warm paper inside the dark panel: the preview is
//                      composed by `buyerPreviewModel()`, which calls the same
//                      function as the public payment page — so it updates as the
//                      owner types and cannot disagree with the page. Switching
//                      payment off turns the preview into the closed notice,
//                      because that is exactly what a buyer gets.
//   4. ІСТОРІЯ ЗМІН   who, when, and which values moved — with the card masked,
//                      because a journal has to be readable, not copyable.
//
// TWO COMPONENTS, TWO JOBS. `BannerPaymentSettingsView` is the markup: every
// number, string and flag arrives as a prop, so the same screen can be rendered
// from a check script with real rows from db.json and no network at all. The
// default export owns the reading and the writing (one read, then PATCH for the
// switch and PUT for the form) and hands the view its four states — loading,
// error with «Спробувати ще», and the ready screen.
//
// WHAT IT DOES NOT DO. It does not create a second row of requisites (there is
// exactly one card, so there is exactly one row), it does not touch the tariff
// invoice's own settings, VIP/ТОП promotion, orders, receipts or payments, and it
// never deletes anything: switching payment off keeps every digit in place.

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import CopyField from '../../../components/ui/CopyField.jsx'
import { AdminIcon, ICONS, dateTime } from '../adminNav.js'
import {
  fetchBannerPaymentHistory,
  fetchBannerPaymentSettings,
  saveBannerPaymentSettings,
  setBannerPaymentsEnabled,
} from '../../../services/bannerPaymentSettingsApi.js'
import { bannerPaymentStatus, maskCardNumber } from '../../../lib/bannerPaymentSettings.js'
import {
  BTN_DARK,
  BTN_GHOST,
  BTN_GOLD,
  CHIP_GOLD,
  CHIP_QUIET,
  EYEBROW,
  ERROR_TEXT,
  HEAD_HINT,
  HEAD_TITLE,
  HINT,
  JOURNAL_CELL,
  JOURNAL_CELL_QUIET,
  JOURNAL_HEAD,
  LABEL,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  PILL_OFF,
  PILL_ON,
  SHEET,
  SHEET_FOOT,
  SHEET_HEAD,
  SHEET_NOTE,
  SHEET_ROW,
  SHEET_STEPS,
  SWITCH_KNOB,
  SWITCH_TRACK,
  buyerPreviewModel,
  fieldClass,
  historyDetails,
  historySummary,
  historyValue,
  historyWho,
  paymentDraftDirty,
  paymentDraftOf,
  paymentFieldList,
  paymentFieldValue,
} from './bannerPaymentSettingsUi.js'

// Row controls, not navigation: the shared icon set carries the latter.
const ALERT = ['M12 9v4', 'M12 17h.01', 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z']
const CHECK = ['M20 6 9 17l-5-5']
const CARET = ['M9 6l6 6-6 6']

/** The one switch of the tab — a track and a label, not a checkbox. */
function PaymentSwitch({ open, busy, onToggle }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={open}
      aria-label={open ? 'Зупинити прийом оплати реклами' : 'Відкрити прийом оплати реклами'}
      title={
        open
          ? 'Покупець перестане бачити номер картки, нові замовлення на оплату не прийматимуться'
          : 'Покупець знову побачить реквізити й зможе надіслати квитанцію'
      }
      disabled={busy}
      onClick={onToggle}
      className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-line-dark bg-graphite px-2.5 py-1.5 transition-colors hover:border-gold/40 disabled:cursor-wait disabled:opacity-70"
    >
      <span
        aria-hidden="true"
        className={`${SWITCH_TRACK} ${open ? 'border-buy/60 bg-buy/70' : 'border-line-dark bg-dark'}`}
      >
        <span className={`${SWITCH_KNOB} ${open ? 'translate-x-[13px]' : 'translate-x-0'}`} />
      </span>
      <span className={`text-[11px] font-bold ${open ? 'text-white' : 'text-pewter'}`}>
        {busy ? 'Зберігаємо…' : open ? 'Прийом відкрито' : 'Прийом зупинено'}
      </span>
    </button>
  )
}

/** One field of the form: label above, input, then its hint — or its refusal. */
function PaymentField({ field, value, error, savedMask, onChange }) {
  const bad = Boolean(error)
  const noteId = `banner-payment-${field.name}-note`
  const common = {
    id: `banner-payment-${field.name}`,
    value: value ?? '',
    placeholder: field.placeholder || '',
    maxLength: field.maxLength || undefined,
    'aria-invalid': bad || undefined,
    'aria-describedby': noteId,
    className: fieldClass(bad),
  }

  return (
    <label className={field.kind === 'textarea' ? 'block sm:col-span-2' : 'block'}>
      <span className={LABEL}>
        {field.label}
        {field.required ? <span className="text-gold"> *</span> : null}
      </span>

      {field.kind === 'textarea' ? (
        <textarea
          {...common}
          rows={field.rows || 4}
          onChange={(event) => onChange(field.name, event.target.value)}
        />
      ) : (
        <input
          {...common}
          type="text"
          inputMode={field.kind === 'card' ? 'numeric' : undefined}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange(field.name, event.target.value)}
        />
      )}

      {bad ? (
        <p id={noteId} className={ERROR_TEXT} role="alert">
          {error}
        </p>
      ) : (
        <p id={noteId} className={HINT}>
          {field.hint}
          {field.name === 'cardNumber' && savedMask ? (
            <span className="mt-0.5 block font-bold text-champagne">У базі зараз: {savedMask}</span>
          ) : null}
        </p>
      )}
    </label>
  )
}

/** The tab's head: the one title, one sentence, and the state of the switch. */
function TabHead({ settings, meta, state }) {
  return (
    <header className="relative overflow-hidden rounded-xl border border-line-dark bg-gradient-to-br from-graphite via-graphite/60 to-dark px-3.5 py-3 pl-4 text-white sm:px-4 sm:pl-5">
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold via-primary to-brass-deep"
      />
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
            Гроші реклами
          </p>
          <h2 className="mt-0.5 font-serif text-lg font-extrabold tracking-tight text-white sm:text-xl">
            Налаштування оплати реклами
          </h2>
          <p className="mt-0.5 max-w-2xl text-[11.5px] leading-snug text-pewter">
            Картка, на яку покупці переказують оплату банерів, прийом оплати та журнал змін. Номер
            картки не лежить у коді сторінки — покупець отримує його з цієї таблиці.
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={state.open ? PILL_ON : PILL_OFF} title={state.label}>
            {state.open ? (
              <span className="h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" />
            ) : null}
            {state.short}
          </span>
          <span className="text-[10px] text-pewter">
            {settings?.updatedAt ? `змінено ${dateTime(settings.updatedAt)}` : 'ще не змінювали'}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-champagne">
            {String(meta?.serviceName || 'MARKET.COM.UA')}
          </span>
        </div>
      </div>
    </header>
  )
}

/** The switch band: one control, one sentence of consequence, one note on access. */
function SwitchBand({ state, busy, notice, onToggle, onDismissNotice }) {
  return (
    <>
      {notice ? (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl border px-2.5 py-2 text-[11.5px] font-semibold leading-snug ${
            notice.tone === 'err'
              ? 'border-danger/40 bg-danger/15 text-white'
              : 'border-buy/40 bg-buy/15 text-white'
          }`}
        >
          <AdminIcon
            paths={notice.tone === 'err' ? ALERT : CHECK}
            className="mt-0.5 h-3.5 w-3.5 shrink-0"
          />
          <span className="flex-1">{notice.text}</span>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Закрити повідомлення"
            className="shrink-0 text-[10px] font-bold text-pewter transition-colors hover:text-white"
          >
            Закрити
          </button>
        </div>
      ) : null}

      <section className={PANEL}>
        <div className={PANEL_HEAD}>
          <div className="min-w-0 flex-1">
            <p className={EYEBROW}>Прийом оплати</p>
            <h3 className={HEAD_TITLE}>Чи берете ви оплату зараз</h3>
            <p className={HEAD_HINT}>
              Вимкнений прийом ховає реквізити від покупця й зупиняє нові замовлення на оплату.
              Нічого не видаляється: увімкніть назад — і покупець побачить ту саму картку.
            </p>
          </div>
          <PaymentSwitch open={state.open} busy={busy} onToggle={onToggle} />
        </div>

        <div className={`${PANEL_BODY} space-y-1.5`}>
          <p
            className={`rounded-lg border px-2 py-1.5 text-[10.5px] leading-snug ${
              state.open
                ? 'border-line-dark bg-graphite/60 text-pewter'
                : 'border-warn/40 bg-warn/10 text-champagne'
            }`}
          >
            {state.hint}
          </p>
          <p className="flex items-start gap-1.5 text-[10px] leading-snug text-pewter">
            <AdminIcon paths={ICONS.shield} className="mt-0.5 h-3 w-3 shrink-0 text-gold" />
            <span>
              Змінювати реквізити може лише адміністратор панелі: сервер приймає запис тільки з
              підтвердженою сесією, а кожна зміна потрапляє в журнал нижче.
            </span>
          </p>
        </div>
      </section>
    </>
  )
}

/** The form band: the fields, their refusals, and the two buttons that end it. */
function RequisitesForm({ meta, fields, draft, fieldErrors, savedMask, dirty, saving, onField, onReset, onSave }) {
  return (
    <section className={PANEL}>
      <div className={PANEL_HEAD}>
        <div className="min-w-0 flex-1">
          <p className={EYEBROW}>Реквізити для переказу</p>
          <h3 className={HEAD_TITLE}>Куди покупець переказує гроші</h3>
          <p className={HEAD_HINT}>
            Отримувач — ім’я власника картки, а не назва сервісу: банк звіряє саме це ім’я. «
            {String(meta?.serviceName || 'MARKET.COM.UA')}» покупець бачить як назву сервісу на
            сторінці оплати.
          </p>
        </div>
        <span className={dirty ? CHIP_GOLD : CHIP_QUIET}>{dirty ? 'Є зміни' : 'Збережено'}</span>
      </div>

      <div className={PANEL_BODY}>
        <div className="grid gap-2 sm:grid-cols-2">
          {fields.map((field) => (
            <PaymentField
              key={field.name}
              field={field}
              value={draft?.[field.name] ?? ''}
              error={fieldErrors?.[field.name] || ''}
              savedMask={field.name === 'cardNumber' ? savedMask : ''}
              onChange={onField}
            />
          ))}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-line-dark pt-2">
          <p className="text-[10px] leading-snug text-pewter">
            {dirty
              ? 'Зміни ще не в базі — покупець бачить збережені реквізити.'
              : 'Форма збігається з тим, що бачить покупець.'}
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={onReset} disabled={!dirty || saving} className={BTN_GHOST}>
              Скасувати зміни
            </button>
            <button type="button" onClick={onSave} disabled={!dirty || saving} className={BTN_GOLD}>
              {saving ? (
                <span
                  aria-hidden="true"
                  className="h-3 w-3 animate-spin rounded-full border-2 border-dark/40 border-t-dark"
                />
              ) : null}
              Зберегти настройки
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}

/** The buyer's own sheet — warm paper inside the dark panel. */
function BuyerPreview({ preview, state }) {
  return (
    <section className={`${PANEL} min-w-0`}>
      <div className={PANEL_HEAD}>
        <div className="min-w-0 flex-1">
          <p className={EYEBROW}>Як бачить покупець</p>
          <h3 className={HEAD_TITLE}>Сторінка оплати замовлення</h3>
          <p className={HEAD_HINT}>
            Попередній перегляд оновлюється, поки ви вводите. Це ті самі рядки, які сторінка оплати
            будує з таблиці.
          </p>
        </div>
        <span className={state.open ? CHIP_GOLD : CHIP_QUIET}>
          {state.open ? 'Показуються' : 'Приховані'}
        </span>
      </div>

      <div className={`${PANEL_BODY} space-y-1.5`}>
        <div className={SHEET}>
          <div className={SHEET_HEAD}>
            <div className="min-w-0">
              <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-primary">
                Реквізити для оплати
              </p>
              <p className="text-[11px] font-extrabold leading-tight text-text">
                Оплата банерної реклами
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-line bg-surface px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.08em] text-text-muted">
              {preview.serviceName}
            </span>
          </div>

          <div className="space-y-1 p-2">
            {!preview.open ? (
              <p className={SHEET_NOTE}>{preview.notice}</p>
            ) : (
              <>
                {preview.missing.length ? (
                  <p className={SHEET_NOTE}>
                    Покупець не побачить {preview.missing.join(' і ')} — переказ зробити нікуди.
                  </p>
                ) : null}

                {preview.rows.map((row) => (
                  <CopyField
                    key={row.key}
                    variant="row"
                    label={row.label}
                    value={row.value}
                    display={row.display}
                    mono={row.mono}
                  />
                ))}

                {!preview.rows.length ? (
                  <p className="rounded-lg border border-dashed border-line bg-surface px-2 py-2 text-[10.5px] leading-snug text-text-muted">
                    Порожньо: заповніть номер картки та отримувача — і рядки з’являться тут.
                  </p>
                ) : null}

                {preview.steps.length ? (
                  <div className={`${SHEET_ROW} block`}>
                    <p className="text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-primary">
                      Як переказати
                    </p>
                    <ol className={SHEET_STEPS}>
                      {preview.steps.map((line, index) => (
                        <li key={`${index}-${line.slice(0, 12)}`} className="list-decimal">
                          {line.replace(/^\d+[.)]\s*/, '')}
                        </li>
                      ))}
                    </ol>
                  </div>
                ) : null}
              </>
            )}
          </div>

          <p className={SHEET_FOOT}>
            Сума й номер замовлення підставляються з конкретного замовлення — у призначенні платежу
            покупець бачить свій номер. Кожне вже створене замовлення зберігає ту картку, яку йому
            показали: зміна реквізитів не переписує історію.
          </p>
        </div>

        <p className={NOTE_TEXT}>
          Кнопка «Я оплатив» і завантаження квитанції живуть на сторінці замовлення — тут показано
          тільки те, що стосується грошей.
        </p>
      </div>
    </section>
  )
}

/** The journal band: who, when, what moved — expandable, masked, never deleted. */
function HistoryBand({ history, historyTotal, historyAll, historyBusy, openEntry, onLoadFullHistory, onToggleEntry }) {
  return (
    <section className={PANEL}>
      <div className={PANEL_HEAD}>
        <div className="min-w-0 flex-1">
          <p className={EYEBROW}>Журнал</p>
          <h3 className={HEAD_TITLE}>Історія змін реквізитів</h3>
          <p className={HEAD_HINT}>
            Хто, коли і що саме змінив. Номер картки в журналі замаскований: видно лише останні
            чотири цифри, щоб запис можна було прочитати, але не скопіювати.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <span className={CHIP_QUIET}>
            <span className="tabular-nums">{historyTotal}</span> записів
          </span>
          {!historyAll && historyTotal > history.length ? (
            <button type="button" onClick={onLoadFullHistory} disabled={historyBusy} className={BTN_DARK}>
              {historyBusy ? 'Читаємо…' : 'Показати всю історію'}
            </button>
          ) : null}
        </div>
      </div>

      {history.length ? (
        <div className="table-scroll" tabIndex={0}>
          <table className="w-full min-w-[520px] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-dark">
                <th scope="col" className={JOURNAL_HEAD}>
                  Коли
                </th>
                <th scope="col" className={JOURNAL_HEAD}>
                  Хто
                </th>
                <th scope="col" className={JOURNAL_HEAD}>
                  Що змінилося
                </th>
                <th scope="col" className={`${JOURNAL_HEAD} w-8 text-right`}>
                  <span className="sr-only">Подробиці</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {history.map((entry) => {
                const id = String(entry?.id || entry?.changedAt || '')
                const open = openEntry === id
                const details = historyDetails(entry)
                return (
                  <Fragment key={id}>
                    <tr className="border-b border-line-dark/60 last:border-b-0">
                      <td className={`${JOURNAL_CELL} whitespace-nowrap tabular-nums`}>
                        {dateTime(entry?.changedAt)}
                      </td>
                      <td className={JOURNAL_CELL_QUIET}>{historyWho(entry)}</td>
                      <td className={`${JOURNAL_CELL} min-w-0`}>
                        <span className="block break-words font-semibold text-white">
                          {historySummary(entry)}
                        </span>
                      </td>
                      <td className="px-1 py-1.5 text-right align-top">
                        {details.length ? (
                          <button
                            type="button"
                            onClick={() => onToggleEntry(open ? '' : id)}
                            aria-expanded={open}
                            aria-label={open ? 'Згорнути подробиці' : 'Показати подробиці'}
                            className="inline-grid h-6 w-6 place-items-center rounded-md border border-line-dark text-pewter transition-colors hover:border-gold/40 hover:text-champagne"
                          >
                            <AdminIcon
                              paths={CARET}
                              className={`h-3 w-3 transition-transform ${open ? 'rotate-90' : ''}`}
                            />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                    {open && details.length ? (
                      <tr className="border-b border-line-dark/60 bg-graphite/40">
                        <td colSpan={4} className="px-2.5 py-1.5">
                          <ul className="space-y-0.5">
                            {details.map((detail) => (
                              <li
                                key={detail.field}
                                className="flex flex-wrap items-baseline gap-x-1.5 text-[10.5px] leading-snug"
                              >
                                <span className="font-bold text-champagne">{detail.label}:</span>
                                <span className="text-pewter line-through">
                                  {historyValue(detail.field, detail.before)}
                                </span>
                                <span aria-hidden="true" className="text-gold">
                                  →
                                </span>
                                <span className="font-semibold text-white">
                                  {historyValue(detail.field, detail.after)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="px-3 py-3">
          <p className="rounded-lg border border-dashed border-line-dark bg-graphite/40 px-2.5 py-2 text-[11px] leading-snug text-pewter">
            Змін ще не було: у таблиці лежать реквізити, з якими сайт продавав рекламу досі. Щойно ви
            збережете нову картку або перемкнете прийом оплати, тут з’явиться перший запис — з датою,
            вашим ім’ям і тим, що саме змінилося.
          </p>
        </div>
      )}
    </section>
  )
}

/**
 * The screen itself — every number and every callback arrives as a prop.
 *
 * Exported so a check script can render the READY state from real rows in
 * db.json, and the two other states, without a browser and without a network.
 */
export function BannerPaymentSettingsView({
  screen = 'ready',
  loadError = '',
  settings = null,
  meta = {},
  draft = null,
  fieldErrors = {},
  notice = null,
  saving = false,
  switching = false,
  history = [],
  historyTotal = 0,
  historyAll = false,
  historyBusy = false,
  openEntry = '',
  actions = {},
}) {
  const state = bannerPaymentStatus(settings)
  const fields = paymentFieldList(meta)
  const dirty = paymentDraftDirty(draft, settings)
  const savedMask = String(settings?.cardNumberMask || maskCardNumber(settings?.cardNumber) || '')
  const preview = buyerPreviewModel(draft || {}, { open: state.open })

  const {
    onRetry = () => {},
    onTogglePayments = () => {},
    onSave = () => {},
    onReset = () => {},
    onField = () => {},
    onLoadFullHistory = () => {},
    onToggleEntry = () => {},
    onDismissNotice = () => {},
  } = actions

  if (screen === 'loading') {
    return (
      <div className="min-w-0 space-y-2.5" aria-busy="true">
        <div className="h-24 animate-pulse rounded-xl border border-line-dark bg-graphite/60" />
        <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)]">
          <div className="h-72 animate-pulse rounded-xl border border-line-dark bg-graphite/60" />
          <div className="h-72 animate-pulse rounded-xl border border-line-dark bg-graphite/60" />
        </div>
        <p className="text-[11px] text-pewter">Читаємо реквізити оплати реклами…</p>
      </div>
    )
  }

  if (screen === 'error') {
    return (
      <section className={`${PANEL} overflow-hidden`}>
        <div className={PANEL_HEAD}>
          <div className="min-w-0">
            <p className={EYEBROW}>Оплата реклами</p>
            <h2 className={HEAD_TITLE}>Не вдалося прочитати налаштування</h2>
          </div>
        </div>
        <div className={`${PANEL_BODY} space-y-2`}>
          <p className="flex items-start gap-1.5 rounded-lg border border-danger/40 bg-danger/15 px-2.5 py-2 text-[11px] font-semibold leading-snug text-white">
            <AdminIcon paths={ALERT} className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
            <span>{loadError || 'Сервер не відповів. Спробуйте ще раз.'}</span>
          </p>
          <p className="text-[10.5px] leading-snug text-pewter">
            Реквізити не показуються покупцеві, поки їх не підтверджено: сторінка оплати будує
            відповідь із цієї таблиці, а не з пам’яті браузера.
          </p>
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={onRetry} className={BTN_GOLD}>
              Спробувати ще
            </button>
            <Link to="/admin" className={BTN_DARK}>
              До панелі
            </Link>
          </div>
        </div>
      </section>
    )
  }

  return (
    <div className="min-w-0 space-y-2.5">
      <TabHead settings={settings} meta={meta} state={state} />

      <SwitchBand
        state={state}
        busy={switching}
        notice={notice}
        onToggle={onTogglePayments}
        onDismissNotice={onDismissNotice}
      />

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:items-start">
        <div className="min-w-0 space-y-2.5">
          <RequisitesForm
            meta={meta}
            fields={fields}
            draft={draft}
            fieldErrors={fieldErrors}
            savedMask={savedMask}
            dirty={dirty}
            saving={saving}
            onField={onField}
            onReset={onReset}
            onSave={onSave}
          />
        </div>

        <BuyerPreview preview={preview} state={state} />
      </div>

      <HistoryBand
        history={history}
        historyTotal={historyTotal}
        historyAll={historyAll}
        historyBusy={historyBusy}
        openEntry={openEntry}
        onLoadFullHistory={onLoadFullHistory}
        onToggleEntry={onToggleEntry}
      />
    </div>
  )
}

// ── The data owner ─────────────────────────────────────────────────────────

export default function BannerPaymentSettingsTab() {
  const [screen, setScreen] = useState('loading') // loading | ready | error
  const [loadError, setLoadError] = useState('')
  const [settings, setSettings] = useState(null)
  const [meta, setMeta] = useState({})
  const [draft, setDraft] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [history, setHistory] = useState([])
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyAll, setHistoryAll] = useState(false)
  const [historyBusy, setHistoryBusy] = useState(false)
  const [openEntry, setOpenEntry] = useState('')
  const [attempt, setAttempt] = useState(0)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    let cancelled = false
    setScreen((prev) => (prev === 'ready' ? prev : 'loading'))

    fetchBannerPaymentSettings()
      .then((data) => {
        if (cancelled || !alive.current) return
        const row = data?.settings || {}
        const list = Array.isArray(data?.history) ? data.history : []
        setSettings(row)
        setDraft(paymentDraftOf(row))
        setMeta(data?.meta || {})
        setHistory(list)
        setHistoryTotal(Number(data?.meta?.historyTotal) || list.length)
        setHistoryAll(false)
        setFieldErrors({})
        setLoadError('')
        setScreen('ready')
      })
      .catch((error) => {
        if (cancelled || !alive.current) return
        setLoadError(String(error?.message || 'Не вдалося прочитати налаштування оплати.'))
        setScreen('error')
      })

    return () => {
      cancelled = true
      alive.current = false
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  /** Take the whole answer a save returns and become it. */
  const adopt = useCallback((data, message, { keepDraft = false } = {}) => {
    const row = data?.settings || {}
    const list = Array.isArray(data?.history) ? data.history : null
    setSettings(row)
    if (!keepDraft) setDraft(paymentDraftOf(row))
    if (data?.meta) setMeta(data.meta)
    if (list) {
      setHistory(list)
      setHistoryAll(false)
      setHistoryTotal((prev) => (Number(data?.meta?.historyTotal) || list.length || prev))
    }
    setFieldErrors({})
    setNotice({ tone: 'ok', text: data?.message || message })
    setOpenEntry('')
  }, [])

  function setField(name, raw) {
    setDraft((prev) => ({ ...(prev || {}), [name]: paymentFieldValue(name, raw) }))
    setFieldErrors((prev) => (prev?.[name] ? { ...prev, [name]: '' } : prev))
  }

  async function save() {
    if (!draft || saving) return
    setSaving(true)
    setNotice(null)
    setFieldErrors({})
    try {
      const data = await saveBannerPaymentSettings({
        recipientName: draft.recipientName,
        bankName: draft.bankName,
        cardNumber: draft.cardNumber,
        iban: draft.iban,
        instructions: draft.instructions,
      })
      adopt(data, 'Налаштування збережено.')
    } catch (error) {
      const refused = error?.fields && typeof error.fields === 'object' ? error.fields : {}
      setFieldErrors(refused)
      setNotice({
        tone: 'err',
        text: String(error?.message || 'Не вдалося зберегти налаштування. Спробуйте ще раз.'),
      })
    } finally {
      setSaving(false)
    }
  }

  async function togglePayments() {
    if (switching || screen !== 'ready') return
    const nextOpen = !bannerPaymentStatus(settings).open
    setSwitching(true)
    setNotice(null)
    try {
      const data = await setBannerPaymentsEnabled(nextOpen)
      // The switch does not own the form: unsaved typing in the fields stays.
      adopt(
        data,
        nextOpen
          ? 'Прийом оплати відкрито — покупець бачить реквізити й може надіслати квитанцію.'
          : 'Прийом оплати зупинено — реквізити покупцеві не показуються, нові замовлення на оплату не приймаються.',
        { keepDraft: true }
      )
    } catch (error) {
      // A switch refused because the row cannot take money names its own fields,
      // so the sentence appears under the card instead of in one red bar.
      const refused = error?.fields && typeof error.fields === 'object' ? error.fields : {}
      setFieldErrors(refused)
      setNotice({
        tone: 'err',
        text: String(error?.message || 'Не вдалося змінити прийом оплати. Спробуйте ще раз.'),
      })
    } finally {
      setSwitching(false)
    }
  }

  async function loadFullHistory() {
    if (historyBusy) return
    setHistoryBusy(true)
    try {
      const rows = await fetchBannerPaymentHistory()
      setHistory(rows)
      setHistoryTotal(rows.length)
      setHistoryAll(true)
    } catch (error) {
      setNotice({
        tone: 'err',
        text: String(error?.message || 'Не вдалося прочитати журнал змін.'),
      })
    } finally {
      setHistoryBusy(false)
    }
  }

  return (
    <BannerPaymentSettingsView
      screen={screen}
      loadError={loadError}
      settings={settings}
      meta={meta}
      draft={draft}
      fieldErrors={fieldErrors}
      notice={notice}
      saving={saving}
      switching={switching}
      history={history}
      historyTotal={historyTotal}
      historyAll={historyAll}
      historyBusy={historyBusy}
      openEntry={openEntry}
      actions={{
        onRetry: reload,
        onTogglePayments: togglePayments,
        onSave: save,
        onReset: () => {
          setDraft(paymentDraftOf(settings))
          setFieldErrors({})
          setNotice(null)
        },
        onField: setField,
        onLoadFullHistory: loadFullHistory,
        onToggleEntry: setOpenEntry,
        onDismissNotice: () => setNotice(null),
      }}
    />
  )
}
