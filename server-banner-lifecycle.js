// ── THE CLOCK IN THE BACKGROUND — nobody has to open the panel ──────────────
//
// Part 7.4 of the banner brief asks for three things the browser cannot give:
//
//   «автоматично активувати в установлену дату й час»  → a tick on the SERVER;
//   «працювати без ручного входу адміністратора»        → no request required;
//   «після перезапуску пропущені події обробити»        → a catch-up at boot.
//
// This file is that clock. It owns no rule: `planBannerTransitions()`
// (src/lib/bannerLifecycle.js) reads the database and says what the dates imply,
// `applyBannerTransitions()` writes it, and this module only decides WHEN the
// question is asked and what is remembered about the asking.
//
// ── WHY AN INTERVAL AND NOT A QUEUE OF TIMERS ──────────────────────────────
//
// The tempting design is «one setTimeout per banner, armed at its start and at
// its end». It is also the one that breaks in exactly the cases the brief names:
// a restart forgets every timer, a clock change moves them, an edited date
// leaves an orphan, and two processes arm the same banner twice. Asking a PURE
// function «what is true now?» once a minute has none of those failure modes —
// the answer is derived from the stored dates on every tick, so a missed tick is
// caught by the next one and a restart changes nothing but the delay.
//
// That is also why the tick is IDEMPOTENT: the markers on the row
// (`lifecycle.activatedFor` / `lifecycle.completedFor`) say what was already
// recorded, so the boot tick, the first interval tick and a manual tick pressed
// at the same second write one line between them, not three.
//
// ── WHAT IT WRITES, AND WHAT IT MUST NEVER TOUCH ───────────────────────────
//
// `adBanners` — only the `lifecycle` sub-object, the two dates when they arrived
// without a zone, and the legacy `expiredRecorded` flag.
// `bannerHistory` — two kinds of line, «Показ розпочато» and «Строк показу
// завершено», signed «Автоматика».
// `bannerScheduler` / `bannerScheduleTicks` — the last run and a SHORT ring of
// runs that did something. Never one row per minute: the owner's database is not
// a heartbeat log.
//
// It never touches `bannerOrders`, receipts, payments, prices, ad slots, VIP/ТОП
// or the visitor's pages. A banner nobody paid for is refused by the engine, not
// confirmed here — money stays the owner's click.
//
// ── A QUIET TICK WRITES NOTHING ────────────────────────────────────────────
//
// db.json is one JSON file rewritten whole. A tick that found nothing to do
// therefore must not rewrite it — otherwise an idle night would cost 1 440
// rewrites of the owner's data for no new information. Only a run that applied a
// transition, or a run that is worth remembering for another reason (the boot
// catch-up, a manual press, an error), is persisted.

import {
  BANNER_LIFECYCLE_TICK_MS,
  BANNER_LIFECYCLE_TIMEZONE,
  BANNER_TICK_LIMIT,
  SYSTEM_ACTOR,
  appendBannerHistory,
  applyBannerTransitions,
  planBannerTransitions,
  recordSchedulerRun,
  schedulerSnapshot,
  schedulerTicks,
} from './src/lib/bannerLifecycle.js'

/** The admin-only door of the scheduler: its state, and a manual tick. */
export const BANNER_LIFECYCLE_PATH = '/api/banner-lifecycle'

const text = (value) => (value == null ? '' : String(value).trim())

/**
 * The runner itself.
 *
 * `readDb` / `writeDb` are the server's own two functions — the same ones every
 * other feature uses, so a banner activated by the clock and a banner published
 * by the owner land in one file, written atomically.
 *
 * Returns `{ tick, start, stop, status }`. `tick()` is SYNCHRONOUS on purpose:
 * the read, the plan, the apply and the write happen in one turn of the event
 * loop, so no second request can slip a half-applied plan into db.json.
 */
export function createBannerLifecycleRunner(dependencies = {}) {
  const deps = dependencies || {}
  const { readDb, writeDb } = deps
  if (typeof readDb !== 'function' || typeof writeDb !== 'function') {
    throw new Error('createBannerLifecycleRunner: readDb and writeDb are required')
  }
  const now = typeof deps.now === 'function' ? deps.now : () => Date.now()
  const tickMs = Math.max(5_000, Number(deps.tickMs) || BANNER_LIFECYCLE_TICK_MS)
  const imageExists = typeof deps.imageExists === 'function' ? deps.imageExists : null
  const log = deps.log || console
  const tickLimit = Number(deps.tickLimit) || BANNER_TICK_LIMIT

  const memory = {
    startedAt: 0,
    timer: null,
    running: false,
    lastRun: null,
    recentRuns: [],
    totals: { ticks: 0, activated: 0, completed: 0, failed: 0 },
    lastError: '',
  }

  /**
   * One pass of the clock.
   *
   * `reason` is «boot» (the catch-up at start-up), «interval» (the ordinary
   * tick) or «manual» (the owner's own press in the panel). Only the first and
   * the third are remembered when nothing happened — a quiet minute has nothing
   * to say.
   */
  function tick(options = {}) {
    const reason = text(options.reason) || 'interval'
    // An overlap can only happen if one tick took longer than the interval;
    // skipping it is right, because the next one asks the same question again.
    if (memory.running) return { skipped: true, reason: 'overlap' }

    memory.running = true
    const startedAt = now()
    try {
      const db = readDb()
      const plan = planBannerTransitions(db, { now: startedAt, imageExists })
      const applied = applyBannerTransitions(db, plan)
      const activated = applied.applied.filter((entry) => entry.kind === 'activate').length
      const completed = applied.applied.filter((entry) => entry.kind === 'complete').length

      const run = {
        id: `tick-${startedAt}-${Math.random().toString(36).slice(2, 7)}`,
        ranAt: new Date(startedAt).toISOString(),
        tickReason: reason,
        scanned: plan.scanned,
        activated,
        completed,
        skipped: plan.skipped.length,
        durationMs: Math.max(0, now() - startedAt),
        note:
          applied.applied.length === 0
            ? reason === 'interval'
              ? ''
              : 'Змін немає — усі строки вже відповідають датам.'
            : [
                activated ? `розпочато: ${activated}` : '',
                completed ? `завершено: ${completed}` : '',
              ]
                .filter(Boolean)
                .join(', '),
      }

      // A quiet interval tick writes nothing: the owner's file is not a log.
      const worthStoring = applied.applied.length > 0 || reason !== 'interval'
      if (worthStoring) {
        recordSchedulerRun(db, run, { limit: tickLimit, tickMs })
        writeDb(db)
      }

      remember(run)
      return { ...run, applied: applied.applied.map((entry) => ({ bannerId: entry.bannerId, kind: entry.kind })), stored: worthStoring }
    } catch (error) {
      memory.totals.failed += 1
      memory.lastError = String(error?.message || error)
      // A failed pass is NOT swallowed: the owner has to know the clock stopped
      // working, and the next tick will try the same question again.
      log.error('[banner-lifecycle] не вдалося обробити строки показу', error)
      return { error: memory.lastError, reason }
    } finally {
      memory.running = false
    }
  }

  /** The last few runs in memory, so the panel can show a heartbeat without I/O. */
  function remember(run) {
    memory.lastRun = run
    memory.recentRuns = [run, ...memory.recentRuns].slice(0, 10)
    memory.totals.ticks += 1
    memory.totals.activated += Number(run.activated) || 0
    memory.totals.completed += Number(run.completed) || 0
    memory.lastError = ''
  }

  /**
   * Start the clock: the catch-up first, then every interval.
   *
   * The catch-up runs BEFORE the interval is armed, so a window that opened or
   * closed while the process was down is recorded with its real moment — not
   * with «now», which would put a lie into the journal of a banner that started
   * three days ago. `unref()` keeps the timer from holding the process open.
   */
  function start() {
    if (memory.timer) return api
    memory.startedAt = now()
    tick({ reason: 'boot' })
    memory.timer = setInterval(() => tick({ reason: 'interval' }), tickMs)
    if (typeof memory.timer.unref === 'function') memory.timer.unref()
    log.log(`[banner-lifecycle] строки показу банера перевіряються щохвилини (${BANNER_LIFECYCLE_TIMEZONE}, кожні ${Math.round(tickMs / 1000)} с)`)
    return api
  }

  /** Stop the clock — used by the checks, never by the site. */
  function stop() {
    if (memory.timer) clearInterval(memory.timer)
    memory.timer = null
    return api
  }

  /**
   * What the panel prints about the automation: is it alive, when did it last
   * look, and what did it do. The memory answers when the process is the one
   * that has been running; the stored row answers after a restart.
   */
  function status() {
    let db = {}
    try {
      db = readDb()
    } catch {
      db = {}
    }
    const stored = schedulerSnapshot(db)
    return {
      timezone: BANNER_LIFECYCLE_TIMEZONE,
      running: Boolean(memory.timer),
      runningNow: memory.running,
      tickMs,
      startedAt: memory.startedAt ? new Date(memory.startedAt).toISOString() : '',
      lastRun: memory.lastRun,
      recentRuns: memory.recentRuns,
      totals: memory.totals,
      lastError: memory.lastError,
      stored,
      storedRuns: schedulerTicks(db, { limit: 10 }),
      actor: SYSTEM_ACTOR,
    }
  }

  const api = { tick, start, stop, status, timezone: BANNER_LIFECYCLE_TIMEZONE, tickMs }
  return api
}

/**
 * The scheduler's admin routes.
 *
 * Both are behind the admin token, because both can write: `status` names every
 * advertiser the clock has started or finished, and `tick` asks it to run now.
 * Nothing here is public — a visitor's page asks `/api/public/banners`, which
 * reads the state these ticks maintain.
 */
export function registerBannerLifecycleRoutes(app, dependencies = {}) {
  const { runner, isAuthed, limiter } = dependencies || {}
  if (!runner) throw new Error('registerBannerLifecycleRoutes: runner is required')

  const guard =
    typeof limiter === 'function'
      ? limiter({ name: 'banner-lifecycle', limit: 240, windowMs: 5 * 60 * 1000 })
      : (_req, _res, next) => next()
  const adminOnly = (req, res) => {
    if (typeof isAuthed === 'function' && isAuthed(req)) return true
    res.status(401).json({ error: 'Unauthorized' })
    return false
  }

  app.get(`${BANNER_LIFECYCLE_PATH}/status`, guard, (req, res) => {
    if (!adminOnly(req, res)) return
    try {
      res.set('Cache-Control', 'no-store')
      res.json(runner.status())
    } catch (error) {
      res.status(500).json({ error: 'Не вдалося прочитати стан автоматики.', detail: String(error?.message || error) })
    }
  })

  // The owner's own press: «перевірити строки зараз». It does exactly what the
  // background tick does — the same plan, the same markers — so pressing it
  // cannot start or finish anything twice.
  app.post(`${BANNER_LIFECYCLE_PATH}/tick`, guard, (req, res) => {
    if (!adminOnly(req, res)) return
    const run = runner.tick({ reason: 'manual' })
    if (run?.error) {
      res.status(500).json({ error: 'Перевірка не вдалася.', detail: run.error })
      return
    }
    res.json(run)
  })
}
