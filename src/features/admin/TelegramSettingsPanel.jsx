import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import StatusChip from '../../components/ui/StatusChip.jsx'
import {
  adminFetchTelegramSettings,
  adminSaveTelegramSettings,
} from '../../services/tariffsApi.js'
import {
  fetchTelegramChats,
  fetchTelegramStatus,
  flushTelegram,
  replaySkippedTelegram,
  runTelegramSelfCheck,
  saveTelegramToken,
  sendTelegramTestMessage,
  testTelegram,
} from '../../services/telegramAdminApi.js'
import TelegramNotifyLog from './TelegramNotifyLog.jsx'
import { AdminIcon, dateTime } from './adminNav.js'

// «Telegram-бот» — як власник чує про гроші, не сидячи в панелі.
//
// Сайт ставить у чергу повідомлення на кожну подію, яка має значення: куплене
// VIP- або ТОП-розміщення, разове підняття, поповнення балансу, новий акаунт,
// куплений рекламний банер — і, як і раніше, замовлення тарифу, квитанцію на
// перевірку, підтвердження, відмову й завершення терміну. Фоновий відправник на
// сервері розбирає цю чергу й віддає її в Bot API, прикріплюючи квитанцію, якщо
// це картинка.
//
// ТОКЕН БОТА ЗБЕРІГАЄТЬСЯ НА СЕРВЕРІ Й У БРАУЗЕР НЕ ПОВЕРТАЄТЬСЯ. Власник вставляє
// його у полі «Токен бота»: рядок іде на сервер, лягає в приватну колекцію
// (читання без входу — 401, поле вирізається з будь-якої відповіді REST) і назад
// не віддається ніколи — сторінка бачить лише «задано ••••1234». Це єдиний шлях,
// яким людина без термінала може підключити бота; змінна середовища
// TELEGRAM_BOT_TOKEN лишається для того, хто обслуговує сервер.
//
// Усе, що мусить поговорити з Telegram (перевірка, тестове повідомлення, чати,
// черга), іде на власні ендпоінти бота (src/services/telegramAdminApi.js), тому
// поганий токен видно тут словами, до яких є дія, а не як тишу в телефоні.
//
// Унизу сторінки — журнал доставки: кожне сповіщення зі своїм станом, кількістю
// спроб і відповіддю Telegram, з фільтрами за станом і подією.

const INPUT =
  'mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-text outline-none transition-colors placeholder:text-text-muted/70 focus:border-primary focus:ring-2 focus:ring-primary/15'

// Перемикачі подій. Порядок — від грошей і реклами до тарифів, у тому ж
// порядку, у якому власник читає свій телефон.
const EVENT_GROUPS = [
  {
    title: 'Реклама, баланс і реєстрація',
    hint: 'Надсилається лише після підтвердженої операції',
    events: [
      { key: 'notifyOnVip', label: 'VIP-розміщення', hint: 'Купили VIP для оголошення' },
      { key: 'notifyOnTop', label: 'ТОП-розміщення', hint: 'Купили ТОП-пакет' },
      { key: 'notifyOnBoost', label: 'Підняття в ТОП', hint: 'Разова послуга підняття' },
      { key: 'notifyOnTopup', label: 'Поповнення балансу', hint: 'Гроші зайшли на баланс' },
      { key: 'notifyOnRegistration', label: 'Новий користувач', hint: 'Хтось створив акаунт' },
      { key: 'notifyOnBanner', label: 'Рекламний банер', hint: 'Купили банерне розміщення' },
    ],
  },
  {
    title: 'Тарифи',
    hint: 'Пайплайн, який працював і раніше — без змін',
    events: [
      { key: 'notifyOnOrder', label: 'Нове замовлення', hint: 'Тариф або замовлення Тов-баннера' },
      { key: 'notifyOnReceipt', label: 'Квитанція на перевірку', hint: 'Тариф або Тов-баннер: покупець прикріпив переказ' },
      { key: 'notifyOnApprove', label: 'Оплату підтверджено', hint: 'Послугу активовано після перевірки' },
      { key: 'notifyOnReject', label: 'Оплату відхилено', hint: 'Разом із причиною відмови' },
      { key: 'notifyOnExpiry', label: 'Термін дії завершився', hint: 'Пакет або показ банера' },
    ],
  },
]

/** Усі перемикачі одним списком — ним же звіряється форма й зберігається рядок. */
const FLAG_KEYS = EVENT_GROUPS.flatMap((group) => group.events.map((event) => event.key))

// Стан у черзі → людське слово. Один словник на сторінку.
const NOTICE_LABEL = {
  vip_purchase: 'VIP-розміщення',
  top_purchase: 'ТОП-розміщення',
  listing_boost: 'Підняття в ТОП',
  balance_topup: 'Поповнення балансу',
  user_registered: 'Новий користувач',
  banner_purchase: 'Рекламний банер',
  banner_order: 'Замовлення Тов-баннера',
  banner_receipt: 'Квитанція банера',
  banner_expired: 'Строк банера минув',
  tariff_order: 'Нове замовлення',
  tariff_receipt: 'Квитанція на перевірку',
  tariff_paid: 'Оплату підтверджено',
  tariff_rejected: 'Оплату відхилено',
  tariff_expired: 'Тариф завершився',
}

const noticeLabel = (type) => NOTICE_LABEL[String(type || '')] || 'Сповіщення'

const STATUS_TONE = {
  sent: 'buy',
  failed: 'danger',
  retry: 'warn',
  queued: 'neutral',
  sending: 'neutral',
  muted: 'neutral',
  skipped: 'info',
}

const STATUS_WORD = {
  sent: 'надіслано',
  failed: 'помилка',
  retry: 'повтор',
  queued: 'у черзі',
  sending: 'надсилається',
  muted: 'вимкнено',
  skipped: 'пропущено',
}

/** Чому саме сервер виконав самоперевірку — одним словом для рядка під нею. */
const SELF_CHECK_SOURCE = {
  boot: 'після запуску сайту',
  periodic: 'за розкладом',
  'auto-recovery': 'повторна, після збою',
  manual: 'вручну',
}

/** «1 проблема», «2 проблеми», «5 проблем» — без «проблеми(и)» у тексті. */
const problemsWord = (count) => {
  const value = Number(count) || 0
  if (value === 1) return '1 проблема'
  if (value >= 2 && value <= 4) return `${value} проблеми`
  return `${value} проблем`
}

function Field({ label, hint, children }) {
  return (
    <label className="block">
      <span className="block text-[10px] font-bold uppercase tracking-[0.13em] text-text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[10px] leading-snug text-text-muted">{hint}</span>}
    </label>
  )
}

function Switch({ on, label, hint, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={on}
      className={`flex w-full items-start gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors ${
        on ? 'border-primary/40 bg-primary/5' : 'border-line bg-surface hover:border-primary/25'
      } disabled:opacity-50`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          on ? 'bg-primary' : 'bg-line'
        }`}
      >
        <span
          className={`h-3 w-3 rounded-full bg-white shadow-sm transition-transform ${on ? 'translate-x-3' : ''}`}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-[12px] font-bold leading-tight text-text">{label}</span>
        {hint && <span className="mt-0.5 block text-[10px] leading-snug text-text-muted">{hint}</span>}
      </span>
    </button>
  )
}

/** The form as it holds the switches — used on load and right after a save. */
const draftFrom = (data) => {
  const next = { enabled: data?.enabled === true, adminChatId: String(data?.adminChatId || '') }
  for (const key of FLAG_KEYS) next[key] = data?.[key] !== false
  return next
}

const EMPTY_DRAFT = draftFrom(null)

/**
 * `initialSettings` / `initialStatus` let the screen be drawn from a known
 * answer (a server render, a preview, a check) instead of its skeleton. The
 * panel itself never passes them: it always reads the bot's state live.
 */
export default function TelegramSettingsPanel({ initialSettings = null, initialStatus = null }) {
  const [settings, setSettings] = useState(initialSettings)
  const [draft, setDraft] = useState(initialSettings ? draftFrom(initialSettings) : EMPTY_DRAFT)

  const [status, setStatus] = useState(initialStatus)
  const [chats, setChats] = useState(null)
  const [loading, setLoading] = useState(!initialSettings)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(null)
  // The answer to the short test below, kept separate from `notice` so it stays
  // on screen next to the button that produced it.
  const [ping, setPing] = useState(null)
  // Bumped after every action that can change the journal, so the log below
  // re-reads itself instead of showing a stale list.
  const [logKey, setLogKey] = useState(0)
  // The token the owner is pasting. It lives in this component's state for as
  // long as the field is on screen and is cleared the moment it is saved — the
  // server never sends it back, and the page never stores it anywhere.
  const [tokenDraft, setTokenDraft] = useState('')
  const [tokenOpen, setTokenOpen] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [settingsData, statusData] = await Promise.all([
        adminFetchTelegramSettings(),
        fetchTelegramStatus().catch(() => null),
      ])
      setSettings(settingsData || null)
      setStatus(statusData || null)
      setDraft(draftFrom(settingsData))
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

  // The sender on the server wakes up every twenty seconds. A screen drawn once
  // would keep lying about it («у черзі 3» long after all three left), so the
  // counters are re-read while this page is open — and immediately when the tab
  // comes back to the front. Only the STATUS is refreshed: the form above must
  // never be overwritten while the owner is typing into it.
  useEffect(() => {
    let alive = true
    const pull = () => {
      if (document.hidden) return
      fetchTelegramStatus()
        .then((next) => {
          if (alive && next) setStatus(next)
        })
        .catch(() => {})
    }
    const timer = setInterval(pull, 20_000)
    const onVisible = () => {
      if (!document.hidden) pull()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [])

  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => setNotice(null), 9000)
    return () => clearTimeout(timer)
  }, [notice])

  const tokenSet = settings?.tokenSet === true
  const tokenPreview = settings?.tokenPreview || ''
  const tokenEnvName = settings?.tokenEnvName || 'TELEGRAM_BOT_TOKEN'
  const tokenSource = settings?.tokenSource || ''
  const legacyTokenPresent = settings?.legacyTokenPresent === true
  // The ID as stored — the test below goes there, not to an unsaved draft.
  const rawChatId = String(settings?.adminChatId || '').trim()
  const configured = Boolean(settings?.enabled && tokenSet && rawChatId)

  const dirty = useMemo(() => {
    if (!settings) return false
    if (Boolean(draft.enabled) !== Boolean(settings.enabled)) return true
    if (String(draft.adminChatId || '').trim() !== String(settings.adminChatId || '')) return true
    return FLAG_KEYS.some((key) => Boolean(draft[key]) !== (settings[key] !== false))
  }, [settings, draft])

  async function save() {
    // A bot switched on without a token or without a chat can only fail
    // silently — the worst possible outcome for the owner. Refuse it here in
    // plain words, before anything leaves the browser.
    if (draft.enabled && !tokenSet) {
      setTokenOpen(true)
      setNotice({
        tone: 'err',
        text: 'Спочатку вставте токен бота в полі «Токен бота» вище — без нього Telegram не приймає повідомлення.',
      })
      return
    }
    if (draft.enabled && !String(draft.adminChatId || '').trim()) {
      setNotice({
        tone: 'err',
        text: 'Вкажіть Telegram ID адміністратора (кнопка «Дізнатися мій ID»), інакше бот не знає, кому писати.',
      })
      return
    }

    setBusy('save')
    setNotice(null)
    try {
      const payload = { enabled: Boolean(draft.enabled), adminChatId: String(draft.adminChatId || '').trim() }
      for (const key of FLAG_KEYS) payload[key] = Boolean(draft[key])

      const data = await adminSaveTelegramSettings(payload)
      setSettings(data || null)
      setDraft(draftFrom(data))
      fetchTelegramStatus()
        .then((next) => setStatus(next || null))
        .catch(() => {})
      setLogKey((value) => value + 1)
      setNotice({ tone: 'ok', text: 'Налаштування бота збережено.' })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  // Save the token the owner pasted. The server writes it down, asks Telegram
  // who the bot is and answers with the identity — so «збережено» here means
  // «Telegram recognised this token», not just «the field was not empty».
  async function saveToken() {
    const value = String(tokenDraft || '').trim()
    if (!value) {
      setNotice({ tone: 'err', text: 'Вставте токен із @BotFather у поле «Токен бота».' })
      return
    }
    setBusy('token')
    setNotice(null)
    try {
      const data = await saveTelegramToken(value)
      setTokenDraft('')
      setSettings(data?.settings || null)
      setLogKey((value2) => value2 + 1)
      fetchTelegramStatus()
        .then((next) => setStatus(next || null))
        .catch(() => {})
      if (data?.verified === false) {
        setNotice({
          tone: 'warn',
          text: `Токен збережено, але Telegram його не підтвердив: ${data.warning || 'невідома помилка'}`,
        })
      } else {
        setTokenOpen(false)
        setNotice({ tone: 'ok', text: data?.message || 'Токен збережено.' })
        // The chat id is the next step and the bot cannot write without it —
        // offer it right away instead of leaving the owner at «не задано».
        if (!String(data?.settings?.adminChatId || '').trim()) {
          loadChats()
        }
      }
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err.detail ? `${err.message} (${err.detail})` : String(err.message || err),
      })
    } finally {
      setBusy('')
    }
  }

  async function removeToken() {
    setBusy('token')
    setNotice(null)
    try {
      const data = await saveTelegramToken({ clear: true })
      setSettings(data?.settings || null)
      setLogKey((value) => value + 1)
      setNotice({ tone: 'ok', text: data?.message || 'Токен видалено.' })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  async function test() {
    setBusy('test')
    setNotice(null)
    try {
      const data = await testTelegram()
      setStatus(data?.status || null)
      setLogKey((value) => value + 1)
      setNotice({
        tone: 'ok',
        text: data?.message
          ? `${data.message}${data.bot?.username ? ` Бот: ${data.bot.username}.` : ''}`
          : 'Тестове повідомлення надіслано — перевірте Telegram.',
      })
    } catch (err) {
      setLogKey((value) => value + 1)
      setNotice({
        tone: 'err',
        text: err.detail ? `${err.message} (${err.detail})` : String(err.message || err),
      })
    } finally {
      setBusy('')
    }
  }

  // «Надіслати тестове повідомлення адміністратору»: one short line, nothing
  // else. It goes to the Telegram ID already saved above, so the owner learns in
  // one press whether the bot reaches his phone — without waiting for a real
  // order to prove it.
  async function sendTest() {
    setBusy('ping')
    setPing(null)
    try {
      const data = await sendTelegramTestMessage()
      setStatus(data?.status || null)
      setLogKey((value) => value + 1)
      setPing({
        tone: 'ok',
        text: data?.message || 'Тестове повідомлення надіслано — перевірте Telegram.',
        detail: data?.text || '',
      })
    } catch (err) {
      setLogKey((value) => value + 1)
      setPing({
        tone: 'err',
        text: err.detail ? `${err.message} (${err.detail})` : String(err.message || err),
        detail: '',
      })
    } finally {
      setBusy('')
    }
  }

  async function loadChats() {
    setBusy('chats')
    setNotice(null)
    try {
      const data = await fetchTelegramChats()
      setChats(Array.isArray(data?.chats) ? data.chats : [])
      setNotice({
        tone: 'ok',
        text: data?.hint || 'Список чатів отримано — натисніть на свій, щоб підставити ID.',
      })
    } catch (err) {
      setChats([])
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  async function flush() {
    setBusy('flush')
    setNotice(null)
    try {
      const data = await flushTelegram()
      setStatus(data?.status || null)
      setLogKey((value) => value + 1)
      setNotice({
        tone: 'ok',
        text: `Надіслано ${Number(data?.sent) || 0}, не вдалося ${Number(data?.failed) || 0}.`,
      })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  // Everything that happened while the bot had no token: one press and those
  // notices reach the phone instead of living only in the panel.
  async function replay() {
    setBusy('replay')
    setNotice(null)
    try {
      const data = await replaySkippedTelegram()
      setStatus(data?.status || null)
      setLogKey((value) => value + 1)
      const queued = Number(data?.queued) || 0
      const rest = Number(data?.remaining) || 0
      setNotice({
        tone: 'ok',
        text: queued
          ? `Поставлено в чергу ${queued}.${rest ? ` Ще ${rest} — натисніть кнопку ще раз.` : ''}`
          : 'Пропущених сповіщень немає — усе вже надіслано.',
      })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  // «Перевірити зараз»: the same check the server runs by itself after every
  // start. The verdict replaces the stored one on screen at once, so the owner
  // does not have to wait for the next poll to see what changed.
  async function runCheck() {
    setBusy('selfcheck')
    setNotice(null)
    try {
      const data = await runTelegramSelfCheck()
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              selfCheck: {
                at: data.at,
                ok: data.ok === true,
                source: data.source || 'manual',
                checks: Array.isArray(data.checks) ? data.checks : [],
                problems: Array.isArray(data.problems) ? data.problems : [],
                failures: Number(data.failures) || 0,
                summary: data.summary || '',
              },
            }
          : prev
      )
      setNotice({
        tone: data.ok ? 'ok' : 'err',
        text: data.ok
          ? 'Самоперевірка пройдена: бот підключений, сповіщення увімкнено, усі шість типів подій на місці.'
          : `${data.summary || 'Перевірка не пройдена'}. Інтеграція не вимкнена — виправте позначене нижче.`,
      })
    } catch (err) {
      setNotice({ tone: 'err', text: String(err.message || err) })
    } finally {
      setBusy('')
    }
  }

  const queue = status?.queue || {}
  const skipped = Number(queue.skipped) || 0
  const mutedCount = Number(queue.muted) || 0
  const recent = Array.isArray(status?.recent) ? status.recent : []
  // The server's own verdict on itself — drawn exactly as it was stored, with
  // no badge invented here.
  const selfCheck = status?.selfCheck || null
  const selfChecks = Array.isArray(selfCheck?.checks) ? selfCheck.checks : []
  const selfProblems = Array.isArray(selfCheck?.problems) ? selfCheck.problems.length : 0

  // Three things must be true before a single message leaves the server. The
  // strip below shows them as ticks, so a quiet phone is explained by the
  // screen instead of being a mystery.
  const steps = [
    {
      label: 'Токен бота',
      done: tokenSet,
      hint: tokenSet ? tokenPreview : 'вставте токен у полі вище',
    },
    { label: 'Telegram ID', done: Boolean(String(draft.adminChatId || '').trim()), hint: 'кому писати' },
    { label: 'Сповіщення', done: Boolean(draft.enabled), hint: draft.enabled ? 'увімкнено' : 'вимкнено' },
  ]

  return (
    <div className="space-y-4">
      <section className="relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5 sm:p-5">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-brass-light via-primary to-brass-deep"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Сповіщення власнику</p>
            <h1 className="mt-0.5 font-serif text-xl font-extrabold tracking-tight text-text sm:text-2xl">
              Telegram-бот
            </h1>
            <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-text-muted">
              Куплені VIP і ТОП, підняття оголошень, поповнення балансу, нові акаунти й рекламні банери — плюс
              замовлення тарифів, квитанції, підтвердження й відмови. Квитанція-картинка прикріплюється до
              повідомлення, щоб перевірити переказ можна було з телефона.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <StatusChip tone={configured ? 'buy' : 'gold'} size="xs" dot>
                {configured ? 'Бот підключено' : 'Бот не підключено'}
              </StatusChip>
              {tokenSet && (
                <StatusChip tone="neutral" size="xs">
                  токен {tokenPreview}
                </StatusChip>
              )}
              {status?.runtime?.lastSentAt && (
                <span className="text-[11px] text-text-muted">
                  останнє надсилання {dateTime(status.runtime.lastSentAt)}
                </span>
              )}
            </div>
          </div>
          <Link
            to="/admin/tariffs/orders"
            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon name="card" className="h-3.5 w-3.5" />
            Оплати тарифів
          </Link>
        </div>

        <ul className="relative mt-3 grid gap-1.5 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li
              key={step.label}
              className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${
                step.done ? 'border-buy/25 bg-buy/5' : 'border-line bg-bg/60'
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                  step.done ? 'bg-buy text-white' : 'bg-line text-text-muted'
                }`}
              >
                {step.done ? '✓' : index + 1}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-bold leading-tight text-text">{step.label}</span>
                <span className="block truncate text-[10px] leading-tight text-text-muted">{step.hint}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Self-check ─────────────────────────────────────────────────
          The server proves the integration itself instead of assuming it: after
          every start (which is what an update looks like from here) and then on
          its own clock. Nothing here is painted green by the panel — every tick
          below is a row the server wrote after actually checking. */}
      <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Самоперевірка</h2>
              {selfCheck ? (
                <StatusChip tone={selfCheck.ok ? 'buy' : 'warn'} size="xs" dot>
                  {selfCheck.ok ? 'усе на місці' : problemsWord(selfProblems)}
                </StatusChip>
              ) : (
                <StatusChip tone="neutral" size="xs">
                  ще не виконувалась
                </StatusChip>
              )}
            </div>
            <p className="mt-1 max-w-2xl text-[10.5px] leading-snug text-text-muted">
              Сервер перевіряє з’єднання сам — після кожного оновлення сайту чи перезапуску, далі раз на 30
              хвилин. Якщо зв’язок зник, перевірка повторюється з паузою й відновлюється без вашого втручання;
              інтеграція при цьому не вимикається.
            </p>
          </div>
          <button
            type="button"
            onClick={runCheck}
            disabled={busy === 'selfcheck'}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
          >
            {busy === 'selfcheck' ? (
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
            ) : (
              <AdminIcon paths={['M21 12a9 9 0 1 1-3.5-7.1', 'M21 3v6h-6']} className="h-3.5 w-3.5" />
            )}
            Перевірити зараз
          </button>
        </div>

        {selfChecks.length > 0 && (
          <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4">
            {selfChecks.map((check) => (
              <li
                key={check.key}
                className={`min-w-0 rounded-lg border px-2 py-1.5 ${
                  check.ok ? 'border-buy/25 bg-buy/5' : 'border-warn/30 bg-warn/5'
                }`}
              >
                <div className="flex items-start gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`mt-px flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${
                      check.ok ? 'bg-buy text-white' : 'bg-warn text-white'
                    }`}
                  >
                    {check.ok ? '✓' : '!'}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10.5px] font-bold leading-tight text-text">{check.label}</span>
                    <span className="mt-0.5 block break-words text-[10px] leading-snug text-text-muted">
                      {check.detail || check.hint}
                    </span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}

        {selfCheck?.at && (
          <p className="mt-2 text-[10px] leading-snug text-text-muted">
            Остання перевірка {dateTime(selfCheck.at)}
            {SELF_CHECK_SOURCE[selfCheck.source] ? ` · ${SELF_CHECK_SOURCE[selfCheck.source]}` : ''}
            {selfCheck.ok ? '' : ` · ${selfCheck.summary || `не пройдено: ${problemsWord(selfProblems)}`}`}
          </p>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-[13px] text-danger">{error}</div>
      )}

      {notice && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[13px] ${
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
          <span className="min-w-0 flex-1 break-words">{notice.text}</span>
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

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="h-80 animate-pulse rounded-2xl border border-line bg-surface" />
          <div className="h-80 animate-pulse rounded-2xl border border-line bg-surface" />
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start">
          {/* ── Connection ─────────────────────────────────────────────── */}
          <div className="min-w-0 space-y-4">
            <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Підключення</h2>
                <span className="text-[10px] text-text-muted">токен зберігається лише на сервері</span>
              </div>

              {/* THE FIELD THAT CONNECTS THE BOT. The owner has no terminal:
                  an environment variable he cannot reach is not a setting he
                  can use. He pastes the token from @BotFather here; the server
                  stores it, asks Telegram whether it is good, and answers with
                  the bot's name. The value never comes back to this page — the
                  chip shows only «задано ••••1234». */}
              <div className="mt-3 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">Токен бота</p>
                  <StatusChip tone={tokenSet ? 'buy' : 'warn'} size="xs" dot>
                    {tokenSet ? `задано ${tokenPreview}` : 'не задано'}
                  </StatusChip>
                </div>

                {tokenSet ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="min-w-0 flex-1 break-words text-[11px] leading-snug text-text">
                      {tokenSource === 'env'
                        ? `Токен задано на сервері (${tokenEnvName}). Він у браузер не потрапляє — скопіювати його зі сторінки неможливо.`
                        : 'Токен збережено на сервері. Він у браузер не потрапляє — скопіювати його зі сторінки неможливо.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTokenOpen((value) => !value)}
                      className="rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                    >
                      {tokenOpen ? 'Скасувати' : 'Замінити'}
                    </button>
                    {tokenSource !== 'env' && (
                      <button
                        type="button"
                        onClick={removeToken}
                        disabled={busy === 'token'}
                        className="rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-50"
                      >
                        Видалити
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] leading-snug text-text">
                    Вставте токен, який надіслав <span className="font-semibold text-text">@BotFather</span> (рядок
                    виду <span className="font-mono text-[10px] text-text">123456789:AAH…</span>) і натисніть
                    «Зберегти токен». Він зберігається на сервері й у браузер не повертається.
                  </p>
                )}

                {(!tokenSet || tokenOpen) && (
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      autoComplete="off"
                      spellCheck="false"
                      placeholder="123456789:AAH…"
                      className={`${INPUT} mt-0 min-w-0 flex-1 font-mono text-[12px]`}
                      value={tokenDraft}
                      onChange={(event) => setTokenDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          saveToken()
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={saveToken}
                      disabled={busy === 'token' || !String(tokenDraft).trim()}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
                    >
                      {busy === 'token' && (
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      )}
                      Зберегти токен
                    </button>
                  </div>
                )}

                {legacyTokenPresent && (
                  <p className="mt-1 text-[10px] leading-snug text-warn">
                    На сервері задано змінну {tokenEnvName}, тому використовується вона. Токен, збережений тут, не
                    використовується.
                  </p>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label="Telegram ID адміністратора" hint="Кому надсилати. Дізнайтесь кнопкою нижче.">
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="123456789"
                    className={`${INPUT} tabular-nums`}
                    value={draft.adminChatId}
                    onChange={(event) => setDraft((prev) => ({ ...prev, adminChatId: event.target.value }))}
                  />
                </Field>
                <div className="flex flex-wrap items-end gap-2">
                  <Switch
                    on={draft.enabled}
                    label={draft.enabled ? 'Сповіщення увімкнено' : 'Сповіщення вимкнено'}
                    hint={draft.enabled ? 'Повідомлення надсилаються' : 'Нічого не надсилається'}
                    onClick={() => setDraft((prev) => ({ ...prev, enabled: !prev.enabled }))}
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={save}
                  disabled={!dirty || busy === 'save'}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
                >
                  {busy === 'save' && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  Зберегти
                </button>
                <button
                  type="button"
                  onClick={test}
                  disabled={busy === 'test' || !tokenSet}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                >
                  <AdminIcon paths={['M22 2 11 13', 'M22 2 15 22l-4-9-9-4z']} className="h-3.5 w-3.5" />
                  Перевірити з’єднання
                </button>
                <button
                  type="button"
                  onClick={loadChats}
                  disabled={busy === 'chats' || !tokenSet}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                >
                  <AdminIcon
                    paths={['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z']}
                    className="h-3.5 w-3.5"
                  />
                  Дізнатися мій ID
                </button>
              </div>

              {/* Two minutes of setup, in the order they have to be done. Folded
                  away so the screen stays compact for someone who has done it. */}
              <details className="mt-3 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
                <summary className="cursor-pointer text-[11px] font-bold text-text">
                  Як підключити бота — 3 кроки
                </summary>
                <ol className="mt-1.5 space-y-1 pl-4 text-[11px] leading-snug text-text-muted">
                  <li className="list-decimal">
                    У Telegram відкрийте <span className="font-semibold text-text">@BotFather</span>, надішліть{' '}
                    <span className="font-mono text-[10px] text-text">/newbot</span> і скопіюйте токен.
                  </li>
                  <li className="list-decimal">
                    Вставте токен у поле <span className="font-semibold text-text">«Токен бота»</span> вище й
                    натисніть «Зберегти токен» — сайт сам перевірить його в Telegram і покаже ім’я бота. Нічого
                    запускати чи перезапускати не потрібно.
                  </li>
                  <li className="list-decimal">
                    Напишіть своєму боту <span className="font-mono text-[10px] text-text">/start</span>, натисніть
                    «Дізнатися мій ID», виберіть свій чат, впишіть ID у поле вище й натисніть «Зберегти». «Перевірити
                    з’єднання» надішле тестове повідомлення.
                  </li>
                </ol>
              </details>

              {chats && (
                <div className="mt-3 rounded-lg border border-line bg-bg/60 p-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Чати, у яких бот отримав повідомлення
                  </p>
                  {chats.length === 0 ? (
                    <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
                      Порожньо. Напишіть своєму боту /start у Telegram і натисніть «Дізнатися мій ID» ще раз.
                    </p>
                  ) : (
                    <ul className="mt-1.5 space-y-1">
                      {chats.slice(0, 6).map((chat) => (
                        <li key={chat.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setDraft((prev) => ({ ...prev, adminChatId: String(chat.id) }))
                              setNotice({
                                tone: 'ok',
                                text: `ID ${chat.id} підставлено — натисніть «Зберегти», щоб сповіщення йшли в цей чат.`,
                              })
                            }}
                            className="flex w-full items-center gap-2 rounded-md border border-line bg-surface px-2 py-1.5 text-left transition-colors hover:border-primary/40"
                          >
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[11px] font-semibold text-text">{chat.title}</span>
                              <span className="block truncate text-[10px] text-text-muted">
                                {chat.username || chat.type} · {chat.id}
                              </span>
                            </span>
                            <span className="shrink-0 text-[10px] font-bold text-primary">Підставити</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </section>

            {/* ── One-press test ───────────────────────────────────────── */}
            <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">
                  Тестове повідомлення
                </h2>
                <span className="text-[10px] text-text-muted">
                  {rawChatId ? `на ID ${rawChatId}` : 'ID не вказано'}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] leading-snug text-text-muted">
                Одна кнопка — і бот пише на вказаний Telegram ID. Так видно, що зв’язок живий, ще до першого
                замовлення.
              </p>
              <p className="mt-2 break-words rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 text-[11px] leading-snug text-text">
                «Тестове повідомлення MARKET. Telegram-бот успішно працює»
              </p>
              <button
                type="button"
                onClick={sendTest}
                disabled={busy === 'ping' || !tokenSet}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50 sm:w-auto"
              >
                {busy === 'ping' ? (
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                ) : (
                  <AdminIcon paths={['M22 2 11 13', 'M22 2 15 22l-4-9-9-4z']} className="h-3.5 w-3.5" />
                )}
                Надіслати тестове повідомлення адміністратору
              </button>
              {!tokenSet && (
                <p className="mt-1.5 text-[10px] leading-snug text-text-muted">
                  Спочатку вставте токен бота в полі «Токен бота» вище — без токена Telegram не приймає
                  повідомлення.
                </p>
              )}
              {ping && (
                <div
                  className={`mt-2 rounded-lg border px-2.5 py-2 text-[11px] leading-snug ${
                    ping.tone === 'err'
                      ? 'border-danger/30 bg-danger/10 text-danger'
                      : 'border-buy/25 bg-buy/10 text-buy'
                  }`}
                >
                  <p className="break-words font-semibold">{ping.text}</p>
                  {ping.detail && (
                    <p className="mt-1 break-words text-[10px] text-text-muted">Надісланий текст: «{ping.detail}»</p>
                  )}
                </div>
              )}
            </section>

            {/* ── What is announced ────────────────────────────────────── */}
            <section className="rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Про що повідомляти</h2>
                <span className="text-[10px] text-text-muted">кожен перемикач діє окремо</span>
              </div>
              {EVENT_GROUPS.map((group) => (
                <div key={group.title} className="mt-2.5">
                  <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    {group.title}
                    <span className="ml-1 font-normal normal-case tracking-normal text-text-muted/80">
                      · {group.hint}
                    </span>
                  </p>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {group.events.map((event) => (
                      <Switch
                        key={event.key}
                        on={Boolean(draft[event.key])}
                        label={event.label}
                        hint={event.hint}
                        onClick={() => setDraft((prev) => ({ ...prev, [event.key]: !prev[event.key] }))}
                      />
                    ))}
                  </div>
                </div>
              ))}
              <p className="mt-2 text-[10px] leading-snug text-text-muted">
                Сповіщення завжди дублюються у панелі — на сторінці «Журнал і повідомлення». Telegram лише
                повторює їх на телефон. Кожна операція повідомляється один раз: повторна обробка платежу чи
                перезапуск сервера другого повідомлення не створить.
              </p>
            </section>
          </div>

          {/* ── The queue ──────────────────────────────────────────────── */}
          <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-sm shadow-text/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-text-muted">Черга надсилань</h2>
              <button
                type="button"
                onClick={flush}
                disabled={busy === 'flush'}
                className="rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
              >
                Надіслати зараз
              </button>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                { label: 'У черзі', value: queue.waiting ?? 0, tone: 'text-text' },
                { label: 'Надіслано', value: queue.sent ?? 0, tone: 'text-buy' },
                { label: 'Помилок', value: queue.failed ?? 0, tone: 'text-sold' },
              ].map((cell) => (
                <div key={cell.label} className="min-w-0 rounded-xl border border-line bg-bg/60 px-2.5 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">{cell.label}</p>
                  <p className={`mt-0.5 font-serif text-lg font-extrabold leading-none tabular-nums ${cell.tone}`}>
                    {cell.value}
                  </p>
                </div>
              ))}
            </div>

            {/* How the sender on the server is actually behaving: a row stuck in
                the queue is explained by the last cycle, not by silence. */}
            {status?.runtime?.lastTickAt && (
              <p className="mt-1.5 text-[10px] leading-snug text-text-muted">
                Сервер перевіряє чергу кожні{' '}
                {Math.max(5, Math.round((Number(status.runtime.intervalMs) || 20_000) / 1000))} с · останній цикл{' '}
                {dateTime(status.runtime.lastTickAt)}
                {mutedCount > 0 && ` · вимкнено в налаштуваннях: ${mutedCount}`}
              </p>
            )}

            {status?.lastProblem ? (
              <div className="mt-3 rounded-lg border border-sold/25 bg-sold/5 px-2.5 py-2">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-sold">Остання помилка</p>
                <p className="mt-0.5 break-words text-[11px] leading-snug text-text">
                  {status.lastProblem.error || '—'}
                </p>
                <p className="mt-0.5 text-[10px] text-text-muted">{dateTime(status.lastProblem.createdAt)}</p>
              </div>
            ) : (
              <p className="mt-3 rounded-lg border border-line bg-bg/60 px-2.5 py-2 text-[11px] leading-snug text-text-muted">
                {configured
                  ? 'Помилок немає — усі сповіщення доходять.'
                  : 'Спочатку вставте токен бота й вкажіть Telegram ID, інакше черга не рухатиметься.'}
              </p>
            )}

            {skipped > 0 && (
              <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 px-2.5 py-2">
                <p className="text-[11px] leading-snug text-text">
                  <span className="font-bold">{skipped}</span> сповіщень з’явились, поки бот не працював. Вони є в
                  панелі, але не на телефоні.
                </p>
                <button
                  type="button"
                  onClick={replay}
                  disabled={busy === 'replay' || !configured}
                  className="mt-1.5 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-bold text-white transition-all hover:brightness-110 active:scale-[.99] disabled:opacity-50"
                >
                  {busy === 'replay' && (
                    <span className="h-3 w-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                  )}
                  Надіслати пропущені
                </button>
                {!configured && (
                  <p className="mt-1 text-[10px] leading-snug text-text-muted">
                    Спочатку задайте токен і Telegram ID вище.
                  </p>
                )}
              </div>
            )}

            <div className="mt-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">Останні повідомлення</p>
              {recent.length === 0 ? (
                <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
                  Ще нічого не надсилали. Перше повідомлення з’явиться тут після першої події на сайті.
                </p>
              ) : (
                <ul className="mt-1.5 space-y-1.5">
                  {recent.slice(0, 6).map((row) => (
                    <li key={row.id} className="min-w-0 rounded-lg border border-line bg-bg/60 px-2.5 py-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusChip tone={STATUS_TONE[row.status] || 'neutral'} size="xs">
                          {STATUS_WORD[row.status] || 'у черзі'}
                        </StatusChip>
                        <span className="min-w-0 flex-1 truncate text-[10px] text-text-muted">
                          {row.type ? `${noticeLabel(row.type)} · ` : ''}
                          {dateTime(row.sentAt || row.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 break-words text-[11px] leading-snug text-text">{row.text}</p>
                      {row.error && <p className="mt-0.5 break-words text-[10px] text-sold">{row.error}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <p className="mt-3 text-[10px] leading-snug text-text-muted">
              Токен зберігається на сервері й у браузер не повертається, тому тут видно тільки його останні чотири
              символи. Історія доставки — у журналі нижче.
            </p>
          </section>

          {/* ── Delivery log ─────────────────────────────────────────── */}
          <TelegramNotifyLog
            className="lg:col-span-2"
            refreshKey={logKey}
            onChanged={() => {
              fetchTelegramStatus()
                .then((next) => setStatus(next || null))
                .catch(() => {})
            }}
          />
        </div>
      )}
    </div>
  )
}
