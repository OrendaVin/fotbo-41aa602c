import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useLocation, useSearchParams } from 'react-router-dom'
import { list, patch } from '../../services/api.js'
import {
  actOnBanner,
  deleteBanner,
  listBanners,
  sweepExpiredBanners,
} from '../../services/bannerFormApi.js'
import StatusChip from '../../components/ui/StatusChip.jsx'
import { AdminIcon, ICONS, dateTime, money, plural } from './adminNav.js'
import { BANNER_TAB_VIEWS, bannerAdsPath } from './bannerAdsNav.js'
import BannerFormPanel from './bannerAds/BannerFormPanel.jsx'
import BannerHistoryDialog from './bannerAds/BannerHistoryDialog.jsx'
import {
  BTN_ROW,
  BTN_ROW_GOLD,
  actionNotice,
  bannerCounts,
  bannerPageOf,
  bannerPageOptions,
  bannerPlaceOf,
  bannerPriceText,
  bannerRowActions,
  bannerRowSafeActions,
  bannerRowState,
  bannerSizeText,
  bannerSlotOptions,
  bannerStatusOptions,
  confirmFor,
  emptyFilters,
  filterBannerRows,
  filtersAreOn,
  sortBannerRows,
} from './bannerAds/bannerStatusActions.js'
import HomeBannersPanel from './HomeBannersPanel.jsx'
import ProductBannerPanel from './ProductBannerPanel.jsx'
import ResourceList from './ResourceList.jsx'

// «УСІ БАНЕРИ» — the first tab of the banner section: every banner the site
// shows, in the three shapes it can take.
//
//   Головна й сторінки  the paid bands of the front page and the catalogue —
//                       HomeBannersPanel, untouched. The clock (a banner leaves
//                       by itself when its paid dates are over) is that screen's
//                       own job and stays exactly where it was.
//   Сторінка оголошення the 1200 × 200 strip above «Інші оголошення продавця» —
//                       ProductBannerPanel, untouched.
//   Заявки користувачів the campaigns a user sent from their account
//                       (db.json `bannerRequests`). They are read and decided
//                       HERE, so the owner never has to hunt a generic list for
//                       the one place a request can wait.
//
// THE THREE VIEWS ARE ONE TAB ON PURPOSE: a banner is a banner whatever shape it
// has, and an owner looking for «де мій банер?» should not have to guess which of
// three sidebar rows it lives under.
//
// AND THE TAB OPENS ON THE LEDGER. «Список банерів» is the first view
// (bannerAdsNav.js), because the question behind «Усі банери» is answered by one
// compact table of the whole `adBanners` collection — every banner, whatever
// created it, with its page, its place, its period, its price, its state and the
// moves that change that state. The narrower screens below are still one click
// away and still work; they are no longer the first thing the tab shows, so the
// panel never presents the same banner twice in a row.
//
// THE REQUESTS SCREEN DECIDES ONLY THE REQUEST. Approving marks the campaign as
// approved — it does not invent a banner row behind the owner's back, because a
// banner needs a picture at the right ratio, a paid window and a place. The
// screen says that in one sentence and points at the screen that does create it.

const CHIP =
  'flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors'
const CHIP_ON = 'border-primary bg-gradient-to-r from-primary to-brass-deep text-white shadow-sm shadow-primary/25'
const CHIP_OFF = 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'

const STATUS = {
  pending: { label: 'На перевірці', tone: 'gold' },
  approved: { label: 'Схвалено', tone: 'buy' },
  rejected: { label: 'Відхилено', tone: 'danger' },
}

/** The quieter rail of a tab that holds more than one screen. */
function ViewRail({ activeId }) {
  const views = BANNER_TAB_VIEWS.banners
  return (
    <nav aria-label="Види банерів" className="rounded-xl border border-line bg-surface p-1.5">
      <div className="table-scroll" tabIndex={0}>
        <div className="flex w-max gap-1.5 sm:w-auto sm:flex-wrap">
          {views.map((view) => {
            const active = view.id === activeId
            return (
              <NavLink
                key={view.id}
                to={bannerAdsPath('banners', view.id)}
                title={view.hint}
                aria-current={active ? 'page' : undefined}
                className={`${CHIP} ${active ? CHIP_ON : CHIP_OFF}`}
              >
                <AdminIcon paths={view.icon} className="h-3.5 w-3.5 shrink-0" />
                {view.label}
              </NavLink>
            )
          })}
        </div>
      </div>
    </nav>
  )
}

/** «PATCH /api/bannerRequests failed (401) …» → a sentence the owner can act on. */
function friendlyError(error) {
  const raw = String(error?.message || '')
  const match = raw.match(/\{[\s\S]*"error"\s*:\s*"([^"]+)"/)
  if (match) return match[1]
  if (/\(401\)|Unauthorized/i.test(raw)) {
    return 'Сесія панелі завершилася — увійдіть у панель ще раз, щоб змінити заявку.'
  }
  if (/Failed to fetch|NetworkError/i.test(raw)) {
    return 'Немає зв’язку із сервером. Перевірте з’єднання й спробуйте ще раз.'
  }
  return 'Не вдалося змінити заявку. Спробуйте ще раз.'
}

/**
 * The campaigns users sent from «Банери на сайті». One card per request: the
 * creative, the place the buyer asked for, the money they expect to pay and the
 * two decisions the owner can make.
 */
function BannerRequestsList() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [filter, setFilter] = useState('pending')

  const load = useCallback(async () => {
    setError('')
    try {
      const data = await list('bannerRequests')
      setRows(Array.isArray(data) ? data : [])
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const sorted = useMemo(
    () =>
      [...rows].sort(
        (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime(),
      ),
    [rows],
  )

  const pending = useMemo(
    () => sorted.filter((row) => String(row.status || 'pending') === 'pending'),
    [sorted],
  )
  const shown = filter === 'pending' ? pending : sorted

  const decide = async (row, status) => {
    setBusyId(row.id)
    setError('')
    setNotice('')
    try {
      await patch('bannerRequests', row.id, { status })
      setRows((list_) =>
        list_.map((one) => (String(one.id) === String(row.id) ? { ...one, status } : one)),
      )
      setNotice(
        status === 'approved'
          ? 'Заявку схвалено. Банер з’явиться на сайті, коли ви створите його в розділі «Головна й сторінки».'
          : status === 'rejected'
            ? 'Заявку відхилено.'
            : 'Заявку повернуто на перевірку.',
      )
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusyId('')
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5 text-xs text-text-muted">
        Читаємо заявки…
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-buy/25 bg-buy/5 px-3 py-2 text-xs font-semibold leading-snug text-buy">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-line bg-surface px-3 py-2">
        <span className="inline-flex items-baseline gap-1.5">
          <span className="text-sm font-extrabold tabular-nums text-primary">{pending.length}</span>
          <span className="text-[11px] text-text-muted">
            {plural(pending.length, 'заявка чекає', 'заявки чекають', 'заявок чекають')} рішення
          </span>
        </span>
        <span className="text-[11px] text-text-muted">
          Усього заявок: {sorted.length}
        </span>
        <div className="ml-auto flex items-center gap-1.5">
          {[
            { id: 'pending', label: 'На перевірці' },
            { id: 'all', label: 'Усі' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={filter === tab.id}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                filter === tab.id ? CHIP_ON : CHIP_OFF
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {shown.length ? (
        <ul className="space-y-2">
          {shown.map((row) => {
            const status = String(row.status || 'pending')
            const meta = STATUS[status] || STATUS.pending
            const busy = busyId === row.id
            return (
              <li key={row.id} className="rounded-xl border border-line bg-surface p-2.5">
                <div className="flex flex-wrap items-start gap-2.5">
                  <div className="grid h-16 w-28 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-bg">
                    {row.imageUrl ? (
                      <img
                        src={row.imageUrl}
                        alt={row.campaignTitle || 'Креатив заявки'}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <AdminIcon paths={ICONS.banners} className="h-4 w-4 text-text-muted" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-text">
                        {row.campaignTitle || 'Без назви'}
                      </span>
                      <StatusChip tone={meta.tone}>{meta.label}</StatusChip>
                    </div>
                    <p className="mt-0.5 text-[11px] text-text-muted">
                      {row.bannerType || 'Місце не вказано'}
                      {row.duration ? ` · ${row.duration}` : ''}
                      {Number(row.price) ? ` · ${money(row.price)}` : ''}
                      {row.createdAt ? ` · ${dateTime(row.createdAt)}` : ''}
                    </p>
                    {row.linkUrl ? (
                      <a
                        href={row.linkUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 block truncate font-mono text-[10px] text-primary hover:underline"
                      >
                        {row.linkUrl}
                      </a>
                    ) : null}
                    {row.userName || row.userEmail ? (
                      <p className="mt-0.5 truncate text-[10px] text-text-muted">
                        {[row.userName, row.userEmail].filter(Boolean).join(' · ')}
                      </p>
                    ) : null}
                    {row.comment ? (
                      <p className="mt-1 text-[11px] leading-snug text-text-muted">{row.comment}</p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {status !== 'approved' ? (
                      <button
                        type="button"
                        onClick={() => decide(row, 'approved')}
                        disabled={busy}
                        className="rounded-lg border border-buy/30 bg-buy/10 px-2.5 py-1 text-[11px] font-bold text-buy transition-colors hover:bg-buy/15 disabled:opacity-50"
                      >
                        Схвалити
                      </button>
                    ) : null}
                    {status !== 'rejected' ? (
                      <button
                        type="button"
                        onClick={() => decide(row, 'rejected')}
                        disabled={busy}
                        className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-bold text-text-muted transition-colors hover:border-danger/40 hover:text-danger disabled:opacity-50"
                      >
                        Відхилити
                      </button>
                    ) : null}
                    {status !== 'pending' ? (
                      <button
                        type="button"
                        onClick={() => decide(row, 'pending')}
                        disabled={busy}
                        className="rounded-lg border border-line px-2.5 py-1 text-[11px] font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                      >
                        На перевірку
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="rounded-xl border border-dashed border-line bg-surface p-5 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <AdminIcon paths={ICONS.journal} className="h-4 w-4" />
          </span>
          <p className="mt-2 text-xs font-bold text-text">
            {filter === 'pending' ? 'Нових заявок немає' : 'Заявок ще не було'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-text-muted">
            Заявку надсилає користувач із особистого кабінету: він вибирає місце, строк і креатив.
            Щойно заявка надійде, вона з’явиться тут із позначкою «На перевірці».
          </p>
        </div>
      )}

      <p className="rounded-xl border border-line bg-surface px-3 py-2 text-[11px] leading-relaxed text-text-muted">
        Схвалення змінює лише стан заявки — банер на сайті не створюється автоматично: йому
        потрібні картинка під пропорцію місця, посилання й оплачений строк. Створіть його на
        вкладці{' '}
        <NavLink
          to={bannerAdsPath('banners', 'home')}
          className="font-semibold text-primary hover:underline"
        >
          «Головна й сторінки»
        </NavLink>
        , а місце й розміри подивіться на вкладці{' '}
        <NavLink to={bannerAdsPath('slots')} className="font-semibold text-primary hover:underline">
          «Місця розміщення»
        </NavLink>
        .
      </p>
    </div>
  )
}

// ── «СПИСОК БАНЕРІВ» — the ledger every created banner lands in ─────────────
//
// «Усі банери» → «Список банерів» is the screen task 6 asks for: after a save,
// the banner appears here, with its page, its place, its period, its price and
// its state — and with the moves that change that state:
//
//   Редагувати   opens the same form on `?id=<banner>` (no second screen);
//   Опублікувати puts it on the site (or schedules it, when its start is ahead);
//   Призупинити  takes it off without losing anything, the clock keeps its place;
//   Відновити    brings a paused banner back within its period;
//   Зняти        ends the campaign for good — the row and its history stay;
//   Історія      every move ever made, with what changed and who made it.
//
// THE ROW IS NOT THE AUTHORITY. Which moves a row offers comes from
// `bannerAvailableActions()` and what it says about its state from
// `bannerStatus()` — both in src/lib/bannerSchedule.js, the same module the
// server and the storefront use. The panel therefore cannot offer «Відновити» on
// a draft, and cannot print «Активний» about a banner the page stopped drawing.
//
// NOTHING IS FAKED. While the read is on its way the table says «Читаємо…»; a
// failed read says what failed and offers «Спробувати ще» instead of a plausible
// list that is not the owner's; an empty list is an empty list, with the one
// useful sentence and a way to create the first banner.
//
// THE CLOCK IS REAL TOO. The page re-reads its own minute every minute, so a
// banner whose period ran out while this tab was open turns into «Строк минув»
// on screen, exactly as it already has on the site.

const LEDGER_INPUT =
  'w-full rounded-lg border border-line-dark bg-dark px-2.5 py-1.5 text-xs font-medium text-white placeholder:text-pewter/70 outline-none transition focus:border-gold/60 focus:ring-2 focus:ring-gold/20'

const BTN_FILTER = 'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition'
const BTN_FILTER_ON = 'border-gold/60 bg-gold/15 text-gold'
const BTN_FILTER_OFF =
  'border-line-dark bg-graphite/60 text-pewter hover:border-gold/40 hover:text-champagne'

/** «4 банери» — the counter above the table. */
const ledgerCount = (count) => plural(count, 'банер', 'банери', 'банерів')

/** The address of a banner inside the form — one door, never a second screen. */
const editHref = (row) => `${bannerAdsPath('banners', 'form')}?id=${encodeURIComponent(row.id)}`

/** «#3f2a1c9e» — the id, in the monospaced voice a ledger number deserves. */
const idLabel = (row) => `#${String(row.id || '').slice(0, 8)}`

/** The creative itself, contained so nothing is ever cropped or stretched. */
function Thumb({ row, className = '' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded border border-line-dark bg-graphite ${className}`}
      aria-hidden="true"
    >
      {String(row.imageUrl || '').trim() ? (
        <img
          src={row.imageUrl}
          alt=""
          width={row.imageWidth || undefined}
          height={row.imageHeight || undefined}
          style={{ backgroundColor: row.avgColor || undefined }}
          className="h-full w-full object-contain"
          loading="lazy"
        />
      ) : (
        <AdminIcon paths={ICONS.banners} className="h-3.5 w-3.5 text-pewter" />
      )}
    </span>
  )
}

/**
 * Every button of one row — the same set in the table and on the phone.
 *
 * The four campaign moves come first (they are what the owner came for), then
 * the ledger of the row, and last the housekeeping: «Архівувати» (or «Повернути
 * з архіву») and «Видалити», which appears only where the server really deletes.
 */
function RowActions({ row, now, busy, onAct, onHistory }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Link to={editHref(row)} className={BTN_ROW} title="Відкрити банер у формі">
        Редагувати
      </Link>
      {bannerRowActions(row, now).map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={() => onAct?.(row, action.id)}
          disabled={busy}
          title={action.hint}
          className={action.primary ? BTN_ROW_GOLD : BTN_ROW}
        >
          {busy ? 'Хвилинку…' : action.label}
        </button>
      ))}
      <button
        type="button"
        onClick={() => onHistory?.(row)}
        className={BTN_ROW}
        title="Що відбувалося з банером"
      >
        Історія
      </button>
      {bannerRowSafeActions(row).map((action) => (
        <button
          key={action.id}
          type="button"
          onClick={() => onAct?.(row, action.id)}
          disabled={busy}
          title={action.hint}
          className={action.className || BTN_ROW}
        >
          {action.label}
        </button>
      ))}
    </div>
  )
}

/**
 * One banner as a CARD — what a phone shows instead of the table.
 *
 * A fifty-rem table on a 360px screen is a horizontal scrollbar with a row on
 * it; the same facts stacked read in one glance and every button is thumb-sized.
 * Nothing is hidden by the switch: the card carries the picture, the name, the
 * id, the page, the place, the period, the size, the price, the state and the
 * full set of moves.
 */
function BannerCard({ row, now, busy, onAct, onHistory }) {
  const state = bannerRowState(row, now)
  const page = bannerPageOf(row)
  return (
    <li
      className={`border-b border-line-dark/70 px-3 py-2 last:border-b-0 ${
        state.status === 'active' ? 'bg-gold/[0.05]' : ''
      }`}
    >
      <div className="flex items-start gap-2">
        <Thumb row={row} className="mt-0.5 h-10 w-16" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-[12.5px] font-bold leading-snug text-white">
              {String(row.title || '').trim() || 'Без назви'}
            </p>
            <StatusChip tone={state.tone} size="xs" dot title={state.hint}>
              {state.label}
            </StatusChip>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[9.5px] text-pewter/70">
            {idLabel(row)}
            <span className="font-sans text-[10.5px] text-pewter">· {page.name}</span>
          </p>
          <p className="truncate text-[10.5px] leading-snug text-pewter/85">{bannerPlaceOf(row)}</p>
        </div>
      </div>

      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-0.5 border-t border-line-dark/60 pt-1.5 text-[10.5px]">
        <div className="col-span-2 flex items-baseline justify-between gap-2">
          <dt className="text-pewter">Строк</dt>
          <dd className="min-w-0 truncate text-right text-white/90">{state.schedule}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-pewter">Залишилось</dt>
          <dd className="truncate text-white/90">{state.left.label}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-pewter">Розмір</dt>
          <dd className="truncate tabular-nums text-white/90">{bannerSizeText(row)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-pewter">Вартість</dt>
          <dd className="truncate font-bold tabular-nums text-champagne">{bannerPriceText(row)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <dt className="text-pewter">Історія</dt>
          <dd className="truncate tabular-nums text-white/90">
            {Number(row.historyCount) > 0
              ? `${row.historyCount} ${plural(row.historyCount, 'запис', 'записи', 'записів')}`
              : '—'}
          </dd>
        </div>
      </dl>

      <div className="mt-1.5 flex justify-end">
        <RowActions row={row} now={now} busy={busy} onAct={onAct} onHistory={onHistory} />
      </div>
    </li>
  )
}

/**
 * The table itself — presentational on purpose.
 *
 * It takes the rows it is given and renders them; the screen above owns the
 * read, the filters and the writes. That split is what lets
 * `scripts/banner-list-actions-check.mjs` render this exact markup from real
 * `db.json` rows and read the buttons off it, instead of trusting a comment.
 *
 * TWO SHAPES, ONE SET OF FACTS. From `md` up this is the ledger: six columns,
 * hairline rows, the id in monospace. Below `md` the same rows are drawn as
 * cards (`BannerCard`), so a phone scrolls the page — never the table — and the
 * buttons stay thumb-sized.
 */
export function BannerLedger({ rows = [], now = Date.now(), busyId = '', onAct, onHistory }) {
  return (
    <>
      <ul className="md:hidden">
        {rows.map((row) => (
          <BannerCard
            key={row.id}
            row={row}
            now={now}
            busy={String(busyId) === String(row.id)}
            onAct={onAct}
            onHistory={onHistory}
          />
        ))}
      </ul>

      <div className="hidden md:block">
        <div className="table-scroll" tabIndex={0}>
          <table className="w-full min-w-[50rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-line-dark">
                <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter">
                  Банер
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-1.5 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter">
                  Строк показу
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-1.5 text-right text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter">
                  Розмір
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-1.5 text-right text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter">
                  Вартість
                </th>
                <th scope="col" className="whitespace-nowrap px-2 py-1.5 text-left text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter">
                  Стан
                </th>
                <th scope="col" className="whitespace-nowrap px-3 py-1.5 text-right text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-pewter">
                  Дії
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const state = bannerRowState(row, now)
                const page = bannerPageOf(row)
                const busy = String(busyId) === String(row.id)
                const live = state.status === 'active'
                return (
                  <tr
                    key={row.id}
                    className={`relative border-b border-line-dark/70 align-top transition-colors last:border-b-0 hover:bg-graphite/50 ${
                      live ? 'bg-gold/[0.05]' : ''
                    }`}
                  >
                    <td className="min-w-0 px-3 py-2">
                      <div className="flex items-start gap-2">
                        <Thumb row={row} className="mt-0.5 h-8 w-14" />
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-bold leading-snug text-white">
                            {String(row.title || '').trim() || 'Без назви'}
                          </p>
                          {page.path ? (
                            // A banner that is on the site right now should be one
                            // click from the page it stands on — the owner's way of
                            // checking the advert without hunting the storefront.
                            <a
                              href={page.path}
                              target="_blank"
                              rel="noreferrer"
                              title={`Відкрити сторінку, де стоїть банер: ${page.path}`}
                              className="mt-0.5 flex items-center gap-0.5 text-[10px] leading-snug text-pewter transition-colors hover:text-champagne"
                            >
                              <span className="truncate">{page.name}</span>
                              <span aria-hidden="true" className="shrink-0">
                                ↗
                              </span>
                            </a>
                          ) : (
                            <p className="mt-0.5 truncate text-[10px] leading-snug text-pewter">
                              {page.name}
                            </p>
                          )}
                          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[10px] leading-snug text-pewter/80">
                            <span className="font-mono text-[9.5px] text-pewter/70" title={`ID банера: ${row.id}`}>
                              {idLabel(row)}
                            </span>
                            <span className="truncate">{bannerPlaceOf(row)}</span>
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-2 py-2">
                      <p className="text-[10.5px] leading-snug text-white/90">{state.schedule}</p>
                      <p className="mt-0.5 text-[10px] leading-snug text-pewter">{state.left.label}</p>
                    </td>

                    <td className="whitespace-nowrap px-2 py-2 text-right text-[11px] font-semibold tabular-nums text-pewter">
                      <span title="Розмір макета рекламного місця, px">{bannerSizeText(row)}</span>
                    </td>

                    <td className="whitespace-nowrap px-2 py-2 text-right text-[11.5px] font-bold tabular-nums text-champagne">
                      {bannerPriceText(row)}
                    </td>

                    <td className="px-2 py-2">
                      <StatusChip tone={state.tone} size="xs" dot title={state.hint}>
                        {state.label}
                      </StatusChip>
                      {Number(row.historyCount) > 0 ? (
                        <p className="mt-1 text-[9.5px] text-pewter/80">
                          {row.historyCount} {plural(row.historyCount, 'запис', 'записи', 'записів')}
                        </p>
                      ) : null}
                    </td>

                    <td className="px-3 py-2">
                      <RowActions row={row} now={now} busy={busy} onAct={onAct} onHistory={onHistory} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

/** The container: one read, the filters, the four moves, the history. */
export function BannerListView() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busyId, setBusyId] = useState('')
  const [failedId, setFailedId] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  // The four narrowings the owner asked for beside the search: the page, the
  // place, and the two ends of the period. They narrow the rows already read.
  const [pageId, setPageId] = useState('')
  const [slotKey, setSlotKey] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [historyId, setHistoryId] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const [sweptNotice, setSweptNotice] = useState('')
  const [attempt, setAttempt] = useState(0)

  const takeRows = useCallback((data) => {
    const list_ = Array.isArray(data?.banners) ? data.banners : []
    setRows(list_)
    return list_
  }, [])

  // ── One read, plus the sweep that writes «строк минув» into the history ──
  useEffect(() => {
    let alive = true
    setLoading(true)
    ;(async () => {
      try {
        const data = await listBanners()
        if (!alive) return
        takeRows(data)
        setError('')
      } catch (failure) {
        if (alive) setError(String(failure?.message || 'Не вдалося прочитати банери.'))
      } finally {
        if (alive) setLoading(false)
      }

      // The site is already correct without this call — a banner whose period
      // ran out is not drawn anyway. What the sweep adds is the LINE in the
      // history, so the owner can see when it happened.
      try {
        const swept = await sweepExpiredBanners()
        const expired = Array.isArray(swept?.expired) ? swept.expired : []
        if (!alive || !expired.length) return
        setSweptNotice(
          `${expired.length} ${plural(expired.length, 'банер', 'банери', 'банерів')} — строк показу минув, сайт зняв ${expired.length === 1 ? 'його' : 'їх'} сам.`
        )
        const again = await listBanners()
        if (alive) takeRows(again)
      } catch {
        // A sweep that could not run changes nothing the owner must know now:
        // the statuses on screen are derived from the same clock regardless.
      }
    })()
    return () => {
      alive = false
    }
  }, [takeRows, attempt])

  // The rows' own minute: «Строк минув» appears on screen without a reload.
  useEffect(() => {
    if (!rows.length) return undefined
    const id = setInterval(() => setNow(Date.now()), 60 * 1000)
    return () => clearInterval(id)
  }, [rows.length])

  const counts = useMemo(() => bannerCounts(rows, now), [rows, now])
  const statusOptions = useMemo(() => bannerStatusOptions(rows, { all: 'Усі стани' }, now), [rows, now])
  // The page and place lists are built from the rows that exist — never from a
  // second registry that could offer a page nothing is sold for.
  const pageOptions = useMemo(() => bannerPageOptions(rows), [rows])
  const slotOptions = useMemo(() => bannerSlotOptions(rows), [rows])
  const filters = useMemo(
    () => ({ query, status, pageId, slotKey, from, to }),
    [query, status, pageId, slotKey, from, to]
  )
  const shown = useMemo(() => sortBannerRows(filterBannerRows(rows, filters, now), now), [rows, filters, now])
  const historyRow = rows.find((row) => String(row.id) === String(historyId)) || null
  const filtering = filtersAreOn(filters)

  /** Back to the whole list — the four narrowings and the search at once. */
  const resetFilters = () => {
    const empty = emptyFilters()
    setQuery(empty.query)
    setStatus(empty.status)
    setPageId(empty.pageId)
    setSlotKey(empty.slotKey)
    setFrom(empty.from)
    setTo(empty.to)
  }

  /** One move: the server decides, the list prints what it answered. */
  const act = async (row, action) => {
    const question = confirmFor(action)
    if (question && typeof window !== 'undefined' && !window.confirm(question)) return
    setBusyId(row.id)
    setError('')
    setNotice('')
    setFailedId('')
    try {
      // ── The one move that is not a change of state ─────────────────────
      //
      // «Видалити» removes a draft that nothing depends on. The server has the
      // last word: a banner that ever stood on a page or behind a payment is
      // refused, and the row stays exactly where it was — the sentence that
      // comes back says to archive it instead.
      if (action === 'delete') {
        await deleteBanner(row.id)
        setRows((previous) => previous.filter((one) => String(one.id) !== String(row.id)))
        setNotice(
          `Банер «${String(row.title || '').trim() || 'без назви'}» видалено назавжди — разом із записом про створення. Решта історії розділу не змінилася.`
        )
        setNow(Date.now())
        return
      }

      const answer = await actOnBanner(row.id, action)
      const updated = answer?.banner || null
      if (updated) {
        // The row comes back as the SERVER now reads it — its status, its
        // schedule and its own count of history lines. Nothing is added here:
        // a move that changed nothing writes no line, and the panel must not
        // invent one on screen either.
        setRows((previous) =>
          previous.map((one) => (String(one.id) === String(updated.id) ? { ...one, ...updated } : one))
        )
      }
      setNotice(actionNotice(action, updated || row, Date.now()))
      setNow(Date.now())
    } catch (failure) {
      // THE NAME FIRST. A refusal («Банер ще не готовий до публікації —
      // перевірте: зображення») arrives from the server's own gate, and on a
      // list of thirty rows the owner has to know WHICH banner it is about —
      // so the row's name leads the sentence, and the bar offers the way to the
      // form where the missing field is.
      const name = String(row.title || '').trim() || 'Банер'
      setFailedId(String(row.id))
      setError(
        `${name}: ${String(failure?.message || 'не вдалося змінити банер. Спробуйте ще раз.')}`
      )
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="overflow-hidden rounded-xl border border-line-dark bg-dark text-white">
      {/* ── The head: what this list is, and its two figures ─────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5 border-b border-line-dark bg-gradient-to-r from-graphite via-graphite/50 to-dark px-3.5 py-2 sm:px-4">
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
            Список банерів
          </p>
          <h3 className="mt-0.5 text-[11.5px] font-semibold leading-snug text-white">
            Усі банери сайту
            <span className="font-normal text-pewter">
              {' '}
              — створені тут, у формі або оплаченим замовленням: публікація, пауза, зняття й
              історія в одному рядку
            </span>
          </h3>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <p className="text-[10.5px] text-pewter">
            {loading ? (
              'читаємо…'
            ) : (
              <>
                <span className="text-xs font-extrabold tabular-nums text-gold">{counts.total}</span>{' '}
                {ledgerCount(counts.total)}
                <span className="mx-1 text-pewter/50">·</span>
                <span className="font-semibold tabular-nums text-buy">{counts.active || 0}</span> на
                сайті
              </>
            )}
          </p>
          <Link to={bannerAdsPath('banners', 'form')} className={BTN_ROW_GOLD}>
            <AdminIcon paths={ICONS.banners} className="h-3.5 w-3.5" />
            Додати банер
          </Link>
        </div>
      </div>

      {notice ? (
        <p
          role="status"
          className="border-b border-buy/30 bg-buy/10 px-3.5 py-1.5 text-[11px] font-semibold leading-snug text-champagne sm:px-4"
        >
          {notice}
        </p>
      ) : null}

      {sweptNotice ? (
        <p className="border-b border-warn/30 bg-warn/10 px-3.5 py-1.5 text-[11px] font-semibold leading-snug text-champagne sm:px-4">
          {sweptNotice}
        </p>
      ) : null}

      {error ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-danger/40 bg-danger/15 px-3.5 py-1.5 sm:px-4">
          <p role="alert" className="min-w-0 flex-1 text-[11px] font-semibold leading-snug text-white">
            {error}
          </p>
          {failedId ? (
            <Link
              to={`${bannerAdsPath('banners', 'form')}?id=${encodeURIComponent(failedId)}`}
              className={BTN_ROW_GOLD}
            >
              Виправити у формі
            </Link>
          ) : null}
          <button type="button" onClick={() => setAttempt((value) => value + 1)} className={BTN_ROW}>
            Спробувати ще
          </button>
        </div>
      ) : null}

      {/* ── Search, the four narrowings and the state chips ──────────────── */}
      <div className="border-b border-line-dark px-3.5 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-44">
            <span className="sr-only">Пошук банера</span>
            <AdminIcon
              paths={ICONS.search}
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-pewter"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Пошук: назва, ID, сторінка, місце або посилання…"
              className={`${LEDGER_INPUT} pl-8`}
            />
          </label>
          <p className="ml-auto text-[10.5px] text-pewter">
            <span className="text-xs font-extrabold tabular-nums text-champagne">
              {shown.length}
            </span>{' '}
            {ledgerCount(shown.length)}
            {filtering ? ' у вибірці' : ' усього'}
          </p>
        </div>

        {/*
          THE FOUR NARROWINGS, in one dense row: the page a banner was sold for,
          the place it stands in, and the two ends of its period. They are
          `select`s and `date`s — the controls a phone already knows how to
          open — laid out two-by-two on a narrow screen so nothing is pushed
          sideways and the page never scrolls horizontally.
        */}
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_auto_auto_auto]">
          <label className="min-w-0">
            <span className="sr-only">Фільтр за сторінкою</span>
            <select
              value={pageId}
              onChange={(event) => setPageId(event.target.value)}
              className={`${LEDGER_INPUT} truncate`}
              title="Показати лише банери цієї сторінки"
            >
              <option value="">Усі сторінки</option>
              {pageOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} ({option.count})
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className="sr-only">Фільтр за рекламним місцем</span>
            <select
              value={slotKey}
              onChange={(event) => setSlotKey(event.target.value)}
              className={`${LEDGER_INPUT} truncate`}
              title="Показати лише банери цього рекламного місця"
            >
              <option value="">Усі місця</option>
              {slotOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label} ({option.count})
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-0">
            <span className="sr-only">Показ від дати</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => setFrom(event.target.value)}
              className={`${LEDGER_INPUT} [color-scheme:dark]`}
              title="Період показу: від цієї дати"
              aria-label="Період показу: від дати"
            />
          </label>

          <label className="min-w-0">
            <span className="sr-only">Показ до дати</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
              className={`${LEDGER_INPUT} [color-scheme:dark]`}
              title="Період показу: до цієї дати"
              aria-label="Період показу: до дати"
            />
          </label>

          {/* The reset is a real button, and only while something is narrowed. */}
          <button
            type="button"
            onClick={resetFilters}
            disabled={!filtering}
            className={`${BTN_FILTER_OFF} self-stretch justify-center rounded-lg px-2.5 py-1 text-[10.5px] font-bold disabled:opacity-40`}
          >
            Скинути
          </button>
        </div>

        <div className="table-scroll mt-1.5" role="group" aria-label="Фільтр банерів за станом">
          <div className="flex w-max items-center gap-1 pb-0.5">
            {statusOptions.map((option) => {
              const on = option.id === status
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setStatus(option.id)}
                  aria-pressed={on}
                  className={`${BTN_FILTER} ${on ? BTN_FILTER_ON : BTN_FILTER_OFF}`}
                >
                  {option.label}
                  <span className={`tabular-nums ${on ? 'text-gold' : 'text-pewter/80'}`}>
                    {option.count}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {loading ? (
        <p className="px-3.5 py-4 text-[11.5px] text-pewter sm:px-4">Читаємо банери…</p>
      ) : null}

      {!loading && shown.length ? (
        <BannerLedger
          rows={shown}
          now={now}
          busyId={busyId}
          onAct={act}
          onHistory={(row) => setHistoryId(String(row.id))}
        />
      ) : null}

      {!loading && !shown.length ? (
        <div className="px-4 py-6 text-center">
          <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-gold/10 text-gold">
            <AdminIcon paths={ICONS.banners} className="h-4 w-4" />
          </span>
          <p className="mt-2 text-xs font-bold text-white">
            {filtering ? 'За цим фільтром банерів немає' : 'Банерів ще немає'}
          </p>
          <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-pewter">
            {filtering
              ? 'Змініть пошук, сторінку, місце або дати — у списку лишаються всі створені банери. Кнопка «Скинути» повертає весь список.'
              : 'Створіть перший банер: оберіть сторінку, місце на ній, завантажте один файл — і він з’явиться тут із кнопками публікації та історією.'}
          </p>
          {filtering ? (
            <button type="button" onClick={resetFilters} className={`${BTN_ROW_GOLD} mt-3`}>
              Показати всі банери
            </button>
          ) : (
            <Link to={bannerAdsPath('banners', 'form')} className={`${BTN_ROW_GOLD} mt-3`}>
              Створити банер
            </Link>
          )}
        </div>
      ) : null}

      <p className="border-t border-line-dark px-3.5 py-1.5 text-[10px] leading-snug text-pewter sm:px-4">
        Сайт показує банер лише в межах його строку: до дати початку його не видно, після дати
        завершення він зникає сам. Пауза, зняття й архів зберігають дані, зображення та історію;
        «Видалити» доступне лише для чернетки, за якою немає ні показів, ні оплат. Розмір у рядку —
        це розмір самого рекламного місця, а не банера: змініть його на вкладці{' '}
        <NavLink to={bannerAdsPath('slots')} className="font-semibold text-primary hover:underline">
          «Місця розміщення»
        </NavLink>
        , і число тут зміниться в усіх банерах цього місця одразу.
      </p>

      {historyRow ? (
        <BannerHistoryDialog banner={historyRow} onClose={() => setHistoryId('')} />
      ) : null}
    </section>
  )
}

/**
 * The form view — «Новий банер», or an existing one when the address carries
 * `?id=<banner>`. Reading the id from the address is what makes a banner
 * editable from the list (row → «Редагувати») without a second route, and it is
 * why the panel remounts when the id changes: a form that kept the previous
 * banner's fields would save them over the next one.
 */
function BannerFormView() {
  const [params] = useSearchParams()
  const location = useLocation()
  const bannerId = params.get('id') || ''
  // A just-saved banner parks one sentence in the address's state (see
  // BannerFormPanel → save): the form that opens in its place reads it here.
  const notice = String(location.state?.notice || '')
  return <BannerFormPanel key={bannerId || 'new'} bannerId={bannerId} initialNotice={notice} />
}

export default function BannerBannersTab({ view = '', resources = {}, groups = [] }) {
  const active = BANNER_TAB_VIEWS.banners.find((one) => one.id === view) || BANNER_TAB_VIEWS.banners[0]

  return (
    <div className="space-y-3">
      <ViewRail activeId={active.id} />
      {active.id === 'home' ? <HomeBannersPanel showHomeControl={false} /> : null}
      {active.id === 'list' ? <BannerListView /> : null}
      {active.id === 'listing' ? <ProductBannerPanel /> : null}
      {active.id === 'requests' ? <BannerRequestsList /> : null}
      {active.id === 'form' ? <BannerFormView /> : null}
      {/*
        The rail and footer strips. The generic list of the `banners`
        collection is mounted as-is — the same table, the same search, the same
        edit form at /admin/banners/:id — because it already does the job and
        rewriting it would only risk it. What changed is the DOOR: this view is
        the only way in from the menu, so the owner meets rail banners next to
        the bands they sit beside instead of in a separate sidebar row.
      */}
      {active.id === 'rails' ? (
        <ResourceList resources={resources} groups={groups} resource="banners" embedded />
      ) : null}
    </div>
  )
}
