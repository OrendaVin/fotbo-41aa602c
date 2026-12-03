import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminIcon, HOME_CONTROL_TABS } from './adminNav.js'
import { fetchAdminHomeConfig } from '../../services/homepageApi.js'
import { homeControlSummary } from './panels.js'

// ── «Головна сторінка» — три двері й один рядок правди ──────────────────────
// The front page is edited from three screens (banner, blocks, categories). They
// are one job, and until now the owner met them only in the sidebar — nothing on
// the first screen after login said «ось ваша вітрина».
//
// The paid bands are NOT one of these doors: banner advertising has ONE section
// of its own in the sidebar («Банерна реклама»), and a second shortcut here would
// be the duplicate door the brief asked to remove (see HOME_CONTROL_TABS in
// adminNav.js). The line below the doors still counts the running banners — that
// is a fact about the shop window, not a way into another section.
//
// This card is that sentence. It carries the four doors, and beside them the
// state a visitor would meet right now, read from the same `/api/home/admin/config`
// the control screens read: how many bands are switched on, which are hidden by
// their own headings, how many tiles a shopper sees, and how many paid banners
// are actually running this minute.
//
// It draws NOTHING FABRICATED: every number comes from the server answer, and if
// the request fails (the panel is open on a bad connection) the card keeps the
// four doors and says plainly that the state could not be read — a shop owner
// must never be told «усе гаразд» by a card that simply could not ask.
export default function HomeControlCard() {
  const [config, setConfig] = useState(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    fetchAdminHomeConfig().then((data) => {
      if (!alive) return
      if (data) setConfig(data)
      else setFailed(true)
    })
    return () => {
      alive = false
    }
  }, [])

  const summary = useMemo(
    () => homeControlSummary({ blocks: config?.blocks || [], banners: config?.banners || [] }),
    [config]
  )

  // Visible tiles only — a hidden tile is not on the page, so counting it would
  // make the card disagree with the shop window it describes.
  const tiles = (config?.categories?.tiles || []).filter((tile) => tile.visible !== false)
  const chips = tiles.reduce(
    (total, tile) => total + (Array.isArray(tile.chips) ? tile.chips.length : 0),
    0
  )

  return (
    <section className="rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="font-serif text-lg font-bold text-text">Головна сторінка</h2>
          <p className="mt-0.5 text-xs text-text-muted">
            {failed
              ? 'Стан головної зараз прочитати не вдалося — відкрийте розділ, щоб побачити його наново.'
              : config
                ? summary.label
                : 'Читаємо стан головної…'}
          </p>
        </div>
        <Link
          to="/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-text transition-colors hover:border-primary/40 hover:text-primary"
        >
          Відкрити головну
          <AdminIcon
            paths={['M14 3h7v7', 'M21 3l-9 9', 'M19 14v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6']}
            className="h-3.5 w-3.5"
          />
        </Link>
      </header>

      <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-3">
        {HOME_CONTROL_TABS.map((tab) => (
          <Link
            key={tab.id}
            to={tab.path}
            className="group flex items-start gap-2.5 bg-surface px-4 py-3.5 transition-colors hover:bg-bg/60"
          >
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/8 text-primary transition-colors group-hover:bg-primary group-hover:text-white">
              <AdminIcon name={tab.icon} className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold text-text">{tab.label}</span>
              <span className="block truncate text-[11px] leading-snug text-text-muted">{tab.hint}</span>
            </span>
          </Link>
        ))}
      </div>

      {config ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-5 py-2.5 text-[11px] text-text-muted">
          <span>
            Плиток на головній: <strong className="font-semibold text-text">{tiles.length}</strong>
            {chips ? ` · підкатегорій: ${chips}` : ''}
          </span>
          <span>
            Рекламних місць: <strong className="font-semibold text-text">{(config.slots || []).length}</strong>
            {' · '}
            {summary.bannersTotal
              ? `банерів зараз: ${summary.live}`
              : 'банерів немає'}
          </span>
          {summary.hiddenLabels.length ? (
            <span className="text-primary">Приховано: {summary.hiddenLabels.join(' · ')}</span>
          ) : (
            <span>Усі блоки показуються покупцям</span>
          )}
        </div>
      ) : null}
    </section>
  )
}
