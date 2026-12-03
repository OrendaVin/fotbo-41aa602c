// HTTP check against the REAL server: the new routes are mounted where the
// generic /api/:collection guard cannot swallow them, and the rest of the site
// still answers exactly as before.
//
//   node tmp/pricing-http-check.mjs
//
// Read-only: it never saves a price.

import { spawn } from 'child_process'

const PORT = 3988
const child = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let log = ''
child.stdout.on('data', (chunk) => (log += chunk.toString()))
child.stderr.on('data', (chunk) => (log += chunk.toString()))

const base = `http://127.0.0.1:${PORT}`

const waitForServer = async () => {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${base}/api/promotion-pricing`)
      if (response.ok) return response
    } catch {
      /* not listening yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`server did not start:\n${log}`)
}

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok })
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

try {
  const first = await waitForServer()
  const data = await first.json()

  check('GET /api/promotion-pricing → 200', first.status === 200, String(first.status))
  check('шість послуг', data.services?.length === 6, String(data.services?.length))
  check('тарифи на місці', data.tariffs?.length >= 27, String(data.tariffs?.length))
  check(
    'жодного дубля (service, days)',
    new Set((data.tariffs || []).map((row) => `${row.serviceCode}|${row.days}`)).size ===
      (data.tariffs || []).length,
  )

  const adminGuard = await fetch(`${base}/api/admin/promotion-pricing`)
  check('адмінське читання без токена → 401', adminGuard.status === 401, String(adminGuard.status))

  const writeGuard = await fetch(`${base}/api/admin/promotion-pricing/vip`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tariffs: [] }),
  })
  check('запис без токена → 401', writeGuard.status === 401, String(writeGuard.status))

  const raw = await fetch(`${base}/api/promotionTariffs`)
  check('сира колекція тарифів без токена → 401', raw.status === 401, String(raw.status))

  // The rest of the site is untouched.
  for (const path of ['/api/home', '/api/categories', '/api/tariffPlans', '/api/promotionServices']) {
    const response = await fetch(`${base}${path}`)
    check(`${path} → 200`, response.status === 200, String(response.status))
  }

  const home = await (await fetch(`${base}/api/home`)).json()
  check(
    'головна віддає VIP-ряд як окремий список',
    Array.isArray(home.listings?.promoted?.vip),
    String(home.listings?.promoted?.vip?.length ?? '—'),
  )
} finally {
  child.kill('SIGTERM')
}

const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} перевірок пройдено`)
if (failed.length) process.exitCode = 1
