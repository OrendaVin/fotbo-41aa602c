import { NavLink } from 'react-router-dom'
import { AdminIcon, HOME_CONTROL_TABS } from './adminNav.js'

// ── The faces of one page ───────────────────────────────────────────────────
// The front page is edited from several screens — the banner's words, the order
// of the sections, the category tiles. They are one job, so each of them wears
// this strip: wherever the owner lands, the others are one press away and he
// never has to hunt the sidebar for them.
//
// The paid bands left this strip when banner advertising became one section of
// its own («Банерна реклама»): one job, one door.
//
// It wraps instead of scrolling sideways: on a 320px phone the tabs become two
// short rows, which is still one glance — a horizontal scroll inside a panel
// hides the last one and looks broken.
export default function HomeControlNav({ className = '' }) {
  return (
    <nav aria-label="Керування головною сторінкою" className={`flex flex-wrap gap-1.5 ${className}`}>
      {HOME_CONTROL_TABS.map((tab) => (
        <NavLink
          key={tab.id}
          to={tab.path}
          title={tab.hint}
          className={({ isActive }) =>
            `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              isActive
                ? 'border-primary bg-primary text-white shadow-sm shadow-primary/25'
                : 'border-line bg-surface text-text-muted hover:border-primary/40 hover:text-primary'
            }`
          }
        >
          <AdminIcon name={tab.icon} className="h-3.5 w-3.5" />
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
