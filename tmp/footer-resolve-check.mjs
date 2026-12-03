// One-off check of the footer resolver: defaults, owner overrides, switches.
import { resolveFooterColumns, FOOTER_GROUPS } from '../src/data/footerLinks.js'

const show = (label, columns) =>
  console.log(
    label,
    columns.map((c) => `${c.title}: ${c.links.map((l) => `${l.label} → ${l.href}`).join(' · ')}`).join('\n   ')
  )

const t = (key, fallback) => fallback

show('DEFAULTS', resolveFooterColumns({ t, postHref: '/login' }))

show(
  'OWNER OVERRIDES',
  resolveFooterColumns({
    t,
    postHref: '/login',
    overrides: [
      { group: 'info', key: 'about', label: 'Про MARKET', order: 90 },
      { group: 'info', key: 'terms', enabled: false },
      { group: 'users', key: 'ads', enabled: false },
      { group: 'sections', key: 'reviews', label: 'Відгуки покупців', href: '/sellers', order: 5 },
      { group: 'info', key: 'evil', label: 'Зламаний пункт', href: 'javascript:alert(1)' },
      { group: 'info', key: 'evil2', label: 'Чужий сайт', href: 'http://spam.example' },
    ],
  })
)

show(
  'SWITCHES OFF (accounts + seller)',
  resolveFooterColumns({
    t,
    postHref: '/login',
    available: { accounts: false, seller: false },
  })
)

console.log('groups:', FOOTER_GROUPS.map((g) => g.key).join(', '))
