import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, ICONS, plural } from './adminNav.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import ScrollTable, { Th, Td } from '../../components/ui/ScrollTable.jsx'
import { adsPath } from './adsNav.js'
import { adStatsHeadline, adStatsRangeLabel } from './panels.js'
import { getAdStats } from '../../services/adStatsApi.js'

// ── РЕКЛАМА › СТАТИСТИКА РЕКЛАМИ — що реклама принесла й що зараз показується ─
//
// Власник ставить пʼять питань, і всі пʼять мають одну відповідь на цьому екрані:
// скільки реклама принесла, скільки замовлень оплачено, що показується зараз,
// що чекає на оплату і що вже завершилось. Нічого не рахується в браузері:
// цифри складає сервер (src/lib/adStats.js) з тих самих рядків, які вже бачать
// «Моя реклама» й «Замовлення реклами», а цей компонент лише малює відповідь.
// Тому екран не може розійтися з чергою замовлень: це один і той самий список.
//
// ГРОШІ — ТІ, ЩО НАДІЙШЛИ. Дохід рахується лише з оплачених замовлень, тож
// неоплачене не робить вигляду виторгу: воно стоїть окремим показником
// «Очікують оплати», з яким власник і має щось зробити. Місце, що прийшло в
// пакеті, — реальне розміщення, але не окремий продаж, тому воно в показниках
// є, а в сумі — ні.
//
// ЗНИЖКИ Й АКЦІЇ — ЦИФРИ ЗАМОВЛЕННЯ, А НЕ ПОТОЧНОЇ АКЦІЇ. Знижка й назва
// кампанії зафіксовані в замовленні на момент покупки, тож зміна акції сьогодні
// не переписує те, що було віддано вчора.
//
// ПОКАЗИ Й ПЕРЕХОДИ НЕ ВИГАДУЮТЬСЯ. Лічильника показів на сайті немає, тому
// замість цифр екран чесно каже, що обліку немає. Щойно реальні події зʼявляться,
// цей самий блок почне показувати покази, переходи й CTR — без переписування.
//
// ПЕРІОД — КИЇВСЬКИЙ. «Сьогодні», «7 днів», «цей місяць», «цей рік» і власний
// проміжок рахуються днями Europe/Kyiv — тими самими, що й оплати та акції, тож
// «з 1 по 7 листопада» означає одне й те саме на кожному екрані панелі.
//
// ГРОШІ НЕ РЕДАГУЮТЬСЯ. Тут немає жодного поля вводу суми чи статусу: це
// дзеркало, а не другий спосіб керувати замовленнями. Рішення ухвалюються там,
// де живе покупка — у черзі замовлень і в черзі оплат.
//
// ТЕЛЕФОН. Розкладка за послугами живе в ScrollTable (скрол усередині картки),
// до 1024px ті самі рядки стають картками, чипи періоду переносяться
// (`flex-wrap`), а кожна клітинка має `min-w-0` — сторінка ніколи не їде вбік.

const CARD = 'rounded-2xl border border-line bg-surface'

const CONTROL =
  'rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12px] font-semibold text-text outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15'

const LABEL = 'block text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted'

const CHIP =
  'shrink-0 rounded-lg border px-2.5 py-1.5 text-[11.5px] font-semibold transition-colors'

const CHIP_ON = 'border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25'

const CHIP_OFF = 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'

const FILTER_ICON = ['M4 6h16', 'M7 12h10', 'M10 18h4']

const REFRESH_ICON = ['M21 12a9 9 0 1 1-3-6.7', 'M21 3v6h-6']

/**
 * The periods of the strip. The list also comes from the server (a payload
 * carries `periods`), but the switcher must be drawn BEFORE the first answer
 * arrives — otherwise the screen would open with no way to change anything.
 */
const PERIODS = [
  { id: 'today', label: 'Сьогодні' },
  { id: '7d', label: '7 днів' },
  { id: '30d', label: '30 днів' },
  { id: 'month', label: 'Цей місяць' },
  { id: 'year', label: 'Цей рік' },
  { id: 'all', label: 'За весь час' },
  { id: 'custom', label: 'Свій період' },
]

/** The opening view: a month — long enough to hold numbers, short enough to read. */
const DEFAULT_FILTERS = { period: '30d', from: '', to: '' }

/** The mark of each of the six services, so a row is recognised before it is read. */
const SERVICE_ICONS = {
  vip: ICONS.star,
  top: ICONS.promote,
  bump: ICONS.bump,
  highlight: ICONS.sparkle,
  site_banner: ICONS.banners,
  product_banner: ICONS.topBanner,
}

/** An empty period is not a broken screen: one line says what happened. */
const emptyRow = { orders: 0, paidOrders: 0, pendingOrders: 0, revenue: 0, revenueLabel: '0 ₴', discountTotal: 0, discountTotalLabel: '0 ₴', promoUsageCount: 0, activePlacements: 0, finishedPlacements: 0, packagePlacements: 0 }

/** Один показник у смузі: підпис-мікрокапс, велике число, тихий рядок-пояснення. */
function Tile({ label, value, hint, tone = 'plain', icon }) {
  const ink =
    tone === 'gold'
      ? 'text-primary'
      : tone === 'money'
        ? 'text-buy'
        : tone === 'warn'
          ? 'text-warn'
          : 'text-text'
  return (
    <div className="min-w-0 bg-surface px-3 py-2.5">
      <p className="flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
        {icon ? <AdminIcon paths={icon} className="h-3 w-3 shrink-0 text-primary/70" /> : null}
        <span className="min-w-0 truncate">{label}</span>
      </p>
      <p
        className={`mt-0.5 truncate font-serif text-lg font-extrabold leading-tight tracking-tight tabular-nums ${ink}`}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 truncate text-[10.5px] leading-snug text-text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

/** Один рядок розкладки за послугами на телефоні — та сама інформація, стовпчиком. */
function ServiceCard({ row }) {
  return (
    <li className="min-w-0 px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5">
          <AdminIcon
            paths={SERVICE_ICONS[row.key]}
            className="h-3.5 w-3.5 shrink-0 text-primary/70"
          />
          <span className="min-w-0 truncate text-[12.5px] font-bold text-text">{row.label}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap font-serif text-[13px] font-extrabold tabular-nums text-text">
          {row.revenueLabel}
        </span>
      </div>
      <p className="mt-1 text-[11px] leading-snug text-text-muted">
        {row.orders === 0
          ? 'Замовлень ще не було'
          : `${row.orders} ${plural(row.orders, 'замовлення', 'замовлення', 'замовлень')} · ${row.paidOrders} ${plural(row.paidOrders, 'оплачене', 'оплачені', 'оплачених')} · ${row.discountTotal > 0 ? `знижка ${row.discountTotalLabel}` : 'без знижки'}`}
        {row.promoUsageCount > 0 ? ` · акцій ${row.promoUsageCount}` : ''}
      </p>
      {row.orders === 0 ? null : (
        <p className="mt-0.5 text-[11px] leading-snug text-text-muted">
          Показується: {row.activePlacements} · завершено: {row.finishedPlacements}
          {row.pendingOrders > 0 ? ` · чекають оплати: ${row.pendingOrders}` : ''}
        </p>
      )}
    </li>
  )
}

/**
 * `initialData` — готова відповідь сервера (для перевірки або іншого екрана);
 * без неї панель питає свій маршрут сама.
 */
export default function AdsStatsPanel({ initialData = null }) {
  const [data, setData] = useState(initialData)
  // The screen opens on the period it was given WITH the answer (a re-opened
  // tab keeps its filter), and on a month when it starts from nothing.
  const [filters, setFilters] = useState(() => {
    const preset = initialData?.period?.preset
    if (!preset) return DEFAULT_FILTERS
    return {
      period: preset,
      from: initialData.period.from || '',
      to: initialData.period.to || '',
    }
  })
  const [loading, setLoading] = useState(!initialData)
  const [error, setError] = useState('')
  const firstLoad = useRef(Boolean(initialData))

  /** Один запит — одна відповідь. Параметри передаються явно, без стану в замиканні. */
  const load = useCallback((params) => {
    setLoading(true)
    return getAdStats(params)
      .then((answer) => {
        setData(answer)
        setError('')
        return answer
      })
      .catch((err) => {
        setError(
          err?.message?.includes('(401)')
            ? 'Сесія панелі завершилася — увійдіть знову, щоб побачити статистику.'
            : 'Не вдалося отримати статистику реклами. Перевірте з’єднання й спробуйте ще раз.',
        )
        return null
      })
      .finally(() => setLoading(false))
  }, [])

  // Перший кадр: якщо відповідь уже дали ззовні — не питаємо.
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false
      return undefined
    }
    const timer = setTimeout(() => load(filters), 260)
    return () => clearTimeout(timer)
  }, [filters, load])

  const pick = (period) => {
    // «Свій період» відкривається на тому проміжку, який власник бачить зараз,
    // а не на порожніх полях: інакше перший же вибір дати звузив би історію.
    if (period === 'custom') {
      const current = data?.period || {}
      setFilters({
        period: 'custom',
        from: current.from || '',
        to: current.to || '',
      })
      return
    }
    setFilters({ ...DEFAULT_FILTERS, period })
  }

  const patchRange = (patch) => setFilters((prev) => ({ ...prev, ...patch }))

  const payload = data || {}
  const summary = payload.summary || emptyRow
  const live = payload.live || emptyRow
  const period = payload.period || {}
  const perService = useMemo(
    () => (Array.isArray(payload.perService) ? payload.perService : []),
    [payload.perService],
  )
  const promotions = useMemo(
    () => (Array.isArray(payload.promotions) ? payload.promotions : []),
    [payload.promotions],
  )
  const impressions = payload.impressions || { tracked: false, note: '' }
  // Чотири канали окремо: банери, звичайні оголошення, VIP і ТОП. Сервер віддає
  // їх з тих самих рядків, якими сайт показує рекламу зараз, тож тут немає
  // жодного числа, яке власник не міг би знайти на сайті.
  const channels = payload.channels || {}
  const channelBanners = channels.banners || { site: 0, paid: 0, strip: 0, live: 0 }
  const channelListings = channels.listings || { published: 0, ordinary: 0, vip: 0, top: 0 }
  const headline = adStatsHeadline(data)
  const periodOptions =
    Array.isArray(payload.periods) && payload.periods.length ? payload.periods : PERIODS
  const activePreset = filters.period

  const hasOrders = payload.hasOrders !== false
  const isEmptyPeriod = Boolean(payload.empty)

  return (
    <div className="min-w-0 space-y-3">
      {/* ── Період: готові проміжки (від «Сьогодні» до «Цей рік») і власний ── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold leading-tight text-text">
              Період
            </h2>
            <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">
              {adStatsRangeLabel(period)} · дні за київським часом
              {period.timezone ? ` (${period.timezone})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => load(filters)}
            disabled={loading}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
          >
            <AdminIcon paths={REFRESH_ICON} className="h-3.5 w-3.5" />
            {loading ? 'Оновлюю…' : 'Оновити'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5 sm:px-4">
          {periodOptions.map((option) => {
            const on = activePreset === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => pick(option.id)}
                aria-pressed={on}
                className={`${CHIP} ${on ? CHIP_ON : CHIP_OFF}`}
              >
                {option.label}
              </button>
            )
          })}
        </div>

        {activePreset === 'custom' ? (
          <div className="flex flex-wrap items-end gap-2 border-t border-line px-3 py-2.5 sm:px-4">
            <label className="min-w-0 flex-1 sm:max-w-[10rem]">
              <span className={LABEL}>Від</span>
              <input
                type="date"
                value={filters.from}
                onChange={(event) => patchRange({ from: event.target.value })}
                className={`mt-1 w-full ${CONTROL}`}
                aria-label="Початок періоду"
              />
            </label>
            <label className="min-w-0 flex-1 sm:max-w-[10rem]">
              <span className={LABEL}>До</span>
              <input
                type="date"
                value={filters.to}
                onChange={(event) => patchRange({ to: event.target.value })}
                className={`mt-1 w-full ${CONTROL}`}
                aria-label="Кінець періоду"
              />
            </label>
            <p className="min-w-0 pb-1 text-[11px] leading-snug text-text-muted">
              Порожнє поле означає «без обмеження» — від цієї дати або до неї.
            </p>
          </div>
        ) : null}
      </section>

      {error ? (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-[12.5px] text-danger">
          {error}{' '}
          <button
            type="button"
            onClick={() => load(filters)}
            className="font-bold underline decoration-danger/40 underline-offset-2"
          >
            Спробувати ще раз
          </button>
        </p>
      ) : null}

      {loading && !data ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-16 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : !hasOrders ? (
        // ── Реклами ще ніхто не купував: нулі тут були б схожі на «продажів
        //    немає», тому екран каже прямо, що замовлень іще не було.
        <section className={`${CARD} px-4 py-9 text-center`}>
          <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-primary/10 text-primary">
            <AdminIcon paths={ICONS.chart} className="h-5 w-5" />
          </span>
          <p className="mt-3 font-serif text-base font-bold text-text">
            Рекламних замовлень ще немає
          </p>
          <p className="mx-auto mt-1 max-w-md text-[12.5px] leading-relaxed text-text-muted">
            Статистика зʼявиться сама після першого замовлення рекламної послуги — VIP, ТОП,
            підняття, виділення, банер на сайті чи тов-баннер. Цифри не вигадуються: поки
            замовлень немає, тут немає й показників.
          </p>
          <Link
            to={adsPath('prices')}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-[11.5px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
          >
            <AdminIcon paths={ICONS.tariff} className="h-3.5 w-3.5" />
            Ціни та тарифи
          </Link>
        </section>
      ) : isEmptyPeriod ? (
        // ── Період порожній. Нулі над порожньою таблицею читались би як
        //    «нічого не заробили», тому тут — числа ЗА ВЕСЬ ЧАС і чесна назва:
        //    замовлення нікуди не зникли, вони просто поза обраним проміжком.
        <section className={CARD}>
          <div className="border-b border-line px-3 py-2.5 sm:px-4">
            <h2 className="font-serif text-base font-bold leading-tight text-text">
              За обраний період замовлень немає
            </h2>
            <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">{headline.text}</p>
          </div>

          <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
            <Tile
              label="Дохід за весь час"
              value={live.revenueLabel}
              hint={`${live.paidOrders || 0} ${plural(live.paidOrders || 0, 'оплачене замовлення', 'оплачені замовлення', 'оплачених замовлень')}`}
              tone="gold"
              icon={ICONS.chart}
            />
            <Tile
              label="Оплачені замовлення"
              value={String(live.paidOrders || 0)}
              hint={`з ${live.orders || 0} за весь час`}
              tone="money"
              icon={ICONS.receipt}
            />
            <Tile
              label="Активні розміщення"
              value={String(live.activePlacements || 0)}
              hint="Показуються на сайті"
              icon={ICONS.banners}
            />
            <Tile
              label="Очікують оплати"
              value={String(live.pendingOrders || 0)}
              hint={live.pendingOrders ? 'Грошей ще немає' : 'Нічого не чекає'}
              tone={live.pendingOrders ? 'warn' : 'plain'}
              icon={ICONS.orders}
            />
            <Tile
              label="Завершені розміщення"
              value={String(live.finishedPlacements || 0)}
              hint="Строк минув"
              icon={ICONS.bump}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 py-2 sm:px-4">
            <p className="min-w-0 text-[11px] leading-snug text-text-muted">
              Цифри вище — за весь час. Для обраного проміжку замовлень немає.
            </p>
            <button
              type="button"
              onClick={() => pick('all')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-[11.5px] font-bold text-white transition-all hover:brightness-110 active:scale-[.98]"
            >
              <AdminIcon paths={FILTER_ICON} className="h-3.5 w-3.5" />
              За весь час
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* ── Підсумок: пʼять чисел і одна смуга пояснень ──────────────── */}
          <section className={CARD}>
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
              <div className="min-w-0">
                <h2 className="font-serif text-base font-bold leading-tight text-text">
                  Підсумок за період
                </h2>
                <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">{headline.text}</p>
              </div>
              <StatusChip tone="gold">Дані з бази</StatusChip>
            </div>

            <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
              <Tile
                label="Дохід від реклами"
                value={summary.revenueLabel}
                hint={
                  summary.paidOrders
                    ? `${summary.paidOrders} ${plural(summary.paidOrders, 'оплачене замовлення', 'оплачені замовлення', 'оплачених замовлень')}`
                    : 'Оплат не було'
                }
                tone="gold"
                icon={ICONS.chart}
              />
              <Tile
                label="Оплачені замовлення"
                value={String(summary.paidOrders || 0)}
                hint={`з ${summary.orders || 0} за період`}
                tone="money"
                icon={ICONS.receipt}
              />
              <Tile
                label="Активні розміщення"
                value={String(summary.activePlacements || 0)}
                hint={
                  summary.scheduledPlacements
                    ? `+ ${summary.scheduledPlacements} за розкладом`
                    : 'Показуються на сайті'
                }
                icon={ICONS.banners}
              />
              <Tile
                label="Очікують оплати"
                value={String(summary.pendingOrders || 0)}
                hint={summary.pendingOrders ? 'Грошей ще немає' : 'Нічого не чекає'}
                tone={summary.pendingOrders ? 'warn' : 'plain'}
                icon={ICONS.orders}
              />
              <Tile
                label="Завершені розміщення"
                value={String(summary.finishedPlacements || 0)}
                hint="Строк минув"
                icon={ICONS.bump}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-3 py-2 text-[11px] text-text-muted sm:px-4">
              <span>
                Знижки надано:{' '}
                <strong className="font-bold tabular-nums text-text">
                  {summary.discountTotalLabel}
                </strong>
                {summary.discountOffered > summary.discountTotal ? (
                  <span className="text-text-muted">
                    {' '}
                    (у неоплачених ще {summary.discountOfferedLabel})
                  </span>
                ) : null}
              </span>
              <span>
                Акцій використано:{' '}
                <strong className="font-bold tabular-nums text-text">
                  {summary.promoUsageCount || 0}
                </strong>
              </span>
              {summary.packagePlacements ? (
                <span>
                  Місць із пакетів:{' '}
                  <strong className="font-bold tabular-nums text-text">
                    {summary.packagePlacements}
                  </strong>
                </span>
              ) : null}
              {headline.liveText ? <span className="basis-full">{headline.liveText}</span> : null}
              <Link
                to={adsPath('orders')}
                className="ml-auto inline-flex items-center gap-1 font-bold text-primary transition-colors hover:underline"
              >
                Усі замовлення
                <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3 w-3" />
              </Link>
            </div>
          </section>
        {/* ── Розкладка за шістьма послугами ─────────────────────── */}
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold leading-tight text-text">
                За послугами
              </h2>
              <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">
                Кожна послуга рахується окремо: знижка на VIP не потрапляє в ТОП.
              </p>
            </div>
            <StatusChip tone="neutral" size="xs" className="shrink-0">
              {perService.length} послуг
            </StatusChip>
          </div>

          {/* Компʼютер: щільна таблиця, скрол усередині картки */}
          <div className="hidden lg:block">
            <ScrollTable label="Статистика за рекламними послугами" minWidth="xl">
              <thead>
                <tr>
                  <Th>Послуга</Th>
                  <Th align="right">Замовлень</Th>
                  <Th align="right">Оплачено</Th>
                  <Th align="right">Дохід</Th>
                  <Th align="right">Знижка</Th>
                  <Th align="right">Акцій</Th>
                  <Th align="right">Показується</Th>
                  <Th align="right">Завершено</Th>
                </tr>
              </thead>
              <tbody>
                {perService.map((row) => (
                  <tr key={row.key} className="transition-colors hover:bg-bg/60">
                    <Td>
                      <span className="flex items-center gap-1.5">
                        <AdminIcon
                          paths={SERVICE_ICONS[row.key]}
                          className="h-3.5 w-3.5 shrink-0 text-primary/70"
                        />
                        <span className="whitespace-nowrap text-[12px] font-semibold text-text">
                          {row.short || row.label}
                        </span>
                      </span>
                    </Td>
                    <Td align="right" numeric>
                      {row.orders}
                    </Td>
                    <Td align="right" numeric className="font-semibold">
                      {row.paidOrders}
                    </Td>
                    <Td align="right" numeric className="whitespace-nowrap font-bold">
                      {row.revenueLabel}
                    </Td>
                    <Td align="right" numeric className="whitespace-nowrap text-text-muted">
                      {row.discountTotal > 0 ? row.discountTotalLabel : '—'}
                    </Td>
                    <Td align="right" numeric className="text-text-muted">
                      {row.promoUsageCount || '—'}
                    </Td>
                    <Td align="right" numeric className="font-semibold text-buy">
                      {row.activePlacements || 0}
                    </Td>
                    <Td align="right" numeric className="text-text-muted">
                      {row.finishedPlacements || 0}
                    </Td>
                  </tr>
                ))}
                <tr className="bg-bg/60">
                  <Td className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-text-muted">
                    Разом
                  </Td>
                  <Td align="right" numeric className="font-bold">
                    {summary.orders || 0}
                  </Td>
                  <Td align="right" numeric className="font-bold text-buy">
                    {summary.paidOrders || 0}
                  </Td>
                  <Td align="right" numeric className="whitespace-nowrap font-extrabold">
                    {summary.revenueLabel}
                  </Td>
                  <Td align="right" numeric className="whitespace-nowrap font-bold">
                    {summary.discountTotalLabel}
                  </Td>
                  <Td align="right" numeric className="font-bold">
                    {summary.promoUsageCount || 0}
                  </Td>
                  <Td align="right" numeric className="font-bold text-buy">
                    {summary.activePlacements || 0}
                  </Td>
                  <Td align="right" numeric className="font-bold">
                    {summary.finishedPlacements || 0}
                  </Td>
                </tr>
              </tbody>
            </ScrollTable>
          </div>

          {/* Телефон: ті самі рядки картками — без таблиці й без скролу */}
          <ul className="divide-y divide-line lg:hidden">
            {perService.map((row) => (
              <ServiceCard key={row.key} row={row} />
            ))}
            <li className="flex items-center justify-between gap-2 bg-bg/60 px-3 py-2 text-[11px] font-extrabold uppercase tracking-[0.08em] text-text-muted">
              <span>Разом</span>
              <span className="whitespace-nowrap font-serif text-[12.5px] tabular-nums text-text">
                {summary.revenueLabel}
              </span>
            </li>
          </ul>

          {payload.integrity && payload.integrity.balanced === false ? (
            <p className="border-t border-line px-3 py-2 text-[11px] leading-relaxed text-warn sm:px-4">
              Частина замовлень не належить жодній із шести послуг — саме тому сума рядків
              менша за підсумок. Це видно тут, а не приховано.
            </p>
          ) : null}
        </section>

        {/* ── Акції: яка кампанія скільки продала ────────────────── */}
        <section className={CARD}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold leading-tight text-text">
                Акції та знижки
              </h2>
              <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">
                Знижка й назва кампанії збережені в замовленні — це те, що справді віддали.
              </p>
            </div>
            <Link
              to={adsPath('promotions')}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
            >
              <AdminIcon paths={ICONS.gift} className="h-3.5 w-3.5" />
              Керувати акціями
            </Link>
          </div>

          {promotions.length ? (
            <ul className="divide-y divide-line">
              {promotions.map((row) => (
                <li
                  key={row.title}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2 sm:px-4"
                >
                  <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-text">
                    {row.title}
                  </span>
                  <span className="whitespace-nowrap text-[11px] text-text-muted">
                    {row.uses} {plural(row.uses, 'продаж', 'продажі', 'продажів')}
                  </span>
                  <span className="whitespace-nowrap text-[11px] font-bold tabular-nums text-primary">
                    −{row.discountTotalLabel}
                  </span>
                  <span className="whitespace-nowrap font-serif text-[12px] font-extrabold tabular-nums text-text">
                    {row.revenueLabel}
                  </span>
                  <span className="whitespace-nowrap text-[10.5px] text-text-muted">
                    {row.lastUsedAtLabel || '—'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-3 text-[11.5px] leading-relaxed text-text-muted sm:px-4">
              За цей період знижок не застосовували — усі замовлення оплачені за звичайним
              прайсом.
            </p>
          )}
        </section>
        </>
      )}

      {/* ── Чотири канали окремо: банери, звичайні оголошення, VIP, ТОП ─── */}
      <section className={CARD}>
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-3 py-2.5 sm:px-4">
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold leading-tight text-text">
              Що рекламується на сайті
            </h2>
            <p className="mt-0.5 text-[11.5px] leading-snug text-text-muted">
              Станом на зараз, незалежно від обраного періоду: кожен канал окремо, без подвійного
              рахунку — оголошення з чинним VIP або ТОП не рахується ще й звичайним.
            </p>
          </div>
          <StatusChip tone="neutral">Зараз</StatusChip>
        </div>

        <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
          <Tile
            label="Банери"
            value={String(channelBanners.live || 0)}
            hint={
              channelBanners.live
                ? `сайт ${channelBanners.site} · тов-банер ${channelBanners.strip}`
                : 'Немає чинних банерів'
            }
            icon={ICONS.banners}
          />
          <Tile
            label="Звичайні оголошення"
            value={String(channelListings.ordinary || 0)}
            hint={`з ${channelListings.published || 0} опублікованих`}
            icon={ICONS.box}
          />
          <Tile
            label="VIP"
            value={String(channelListings.vip || 0)}
            hint="Рядок на головній"
            tone="gold"
            icon={ICONS.star}
          />
          <Tile
            label="ТОП"
            value={String(channelListings.top || 0)}
            hint="Перші в каталозі"
            tone="gold"
            icon={ICONS.promote}
          />
        </div>
      </section>

      {/* ── Покази й переходи: тільки якщо їх справді рахують ─────────── */}
      <section className={CARD}>
        <div className="flex items-start gap-2 px-3 py-2.5 sm:px-4">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <AdminIcon paths={ICONS.chart} className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="font-serif text-base font-bold leading-tight text-text">
              Покази й переходи банерів
            </h2>
            <p className="mt-0.5 text-[11.5px] leading-relaxed text-text-muted">
              {impressions.tracked
                ? 'Рахуються з реальних подій сайту — по одному рядку на кожен показ і перехід.'
                : impressions.note ||
                  'Обліку показів на сайті немає, тому тут немає жодної вигаданої цифри.'}
            </p>
          </div>
        </div>

        {impressions.tracked ? (
          <div className="grid grid-cols-3 gap-px border-t border-line bg-line">
            <Tile label="Показів" value={String(impressions.impressions || 0)} />
            <Tile label="Переходів" value={String(impressions.clicks || 0)} tone="money" />
            <Tile label="CTR" value={impressions.ctrLabel || '—'} />
          </div>
        ) : (
          <p className="border-t border-line px-3 py-2 text-[11px] leading-relaxed text-text-muted sm:px-4">
            Дохід, замовлення й розміщення вище — справжні: вони з тих самих рядків, що й у
            чергах замовлень і оплат. Обіцяти покази, яких ніхто не міряв, сайт не буде.
          </p>
        )}
      </section>

      <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted">
        Екран нічого не змінює: це дзеркало замовлень і оплат. Рішення ухвалюються там, де живе
        покупка — у{' '}
        <Link to={adsPath('orders')} className="font-semibold text-primary hover:underline">
          черзі замовлень
        </Link>{' '}
        і в{' '}
        <Link to={adsPath('payments')} className="font-semibold text-primary hover:underline">
          черзі оплат
        </Link>
        .
      </p>
    </div>
  )
}
