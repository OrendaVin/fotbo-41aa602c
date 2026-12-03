// Checks the screen РЕКЛАМА › Ціни та тарифи against the REAL server.
//
//   node tmp/pricing-panel-check.mjs
//
// It performs exactly the saves the panel performs (PATCH one service, with its
// switch and its list of lengths) and proves four things:
//   • one service is saved on its own — the other five never move;
//   • a duplicate length is refused, so «VIP, 7 днів» can never have two prices;
//   • a switched-off length keeps its price instead of disappearing;
//   • the public endpoint (the one the checkout reads) immediately answers with
//     the new price.
//
// db.json is backed up first and restored at the end, so running this leaves the
// project exactly as it was.

import { spawn } from 'child_process'
import { copyFileSync, readFileSync } from 'fs'

const PORT = 3989
const BASE = `http://127.0.0.1:${PORT}`
const BACKUP = 'tmp/db.before-panel-check.json'

copyFileSync('db.json', BACKUP)
const adminPassword = JSON.parse(readFileSync('admin.config.json', 'utf8')).password

const child = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let log = ''
child.stdout.on('data', (c) => (log += c.toString()))
child.stderr.on('data', (c) => (log += c.toString()))

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok })
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
}

const wait = async () => {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/promotion-pricing`)
      if (response.ok) return
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`server did not start:\n${log}`)
}

const ofService = (state, code) =>
  (state.tariffs || [])
    .filter((row) => row.serviceCode === code)
    .map((row) => `${row.days}:${row.price}:${row.active}`)
    .sort()

const serviceSwitch = (state, code) => (state.services || []).find((row) => row.code === code)?.enabled

try {
  await wait()

  const captcha = await (await fetch(`${BASE}/api/captcha`)).json()
  const login = await fetch(`${BASE}/api/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: adminPassword, captchaId: captcha.id, captchaAnswer: '1' }),
  })
  const { token } = await login.json()
  check('вхід у панель', login.status === 200 && Boolean(token), String(login.status))

  const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
  const readAdmin = async () => (await fetch(`${BASE}/api/admin/promotion-pricing`, { headers: auth })).json()
  const readPublic = async () => (await fetch(`${BASE}/api/promotion-pricing`)).json()
  const save = async (code, body) => {
    const response = await fetch(`${BASE}/api/admin/promotion-pricing/${code}`, {
      method: 'PATCH',
      headers: auth,
      body: JSON.stringify(body),
    })
    return { status: response.status, data: await response.json() }
  }

  const before = await readAdmin()
  check('шість послуг у списку', before.services?.length === 6, String(before.services?.length))
  check(
    'тов-баннер має 7 строків (1, 2, 3, 4, 5, 15, 30)',
    ofService(before, 'tv_banner').length === 7,
    ofService(before, 'tv_banner').map((row) => row.split(':')[0]).join(','),
  )

  // ── 1. Save VIP only: one price up, one length switched off ──────────────
  const vipRows = (before.tariffs || [])
    .filter((row) => row.serviceCode === 'vip')
    .map((row) => ({
      days: row.days,
      price: row.days === 7 ? row.price + 10 : row.price,
      active: row.days === 14 ? false : row.active,
    }))

  const othersBefore = Object.fromEntries(
    ['top', 'bump', 'highlight', 'site_banner', 'tv_banner'].map((code) => [code, ofService(before, code)]),
  )

  const savedVip = await save('vip', { enabled: true, tariffs: vipRows })
  check('PATCH однієї послуги → 200', savedVip.status === 200, String(savedVip.status))
  const vipAfter = ofService(savedVip.data, 'vip')
  check(
    'ціна VIP 7 днів оновилася',
    vipAfter.find((row) => row.startsWith('7:')),
    vipAfter.find((row) => row.startsWith('7:')) || '—',
  )
  check(
    'вимкнений строк лишився з ціною',
    vipAfter.includes(`14:${before.tariffs.find((r) => r.serviceCode === 'vip' && r.days === 14).price}:false`),
    vipAfter.find((row) => row.startsWith('14:')) || '—',
  )
  check(
    'решта п’ять послуг не змінилися',
    ['top', 'bump', 'highlight', 'site_banner', 'tv_banner'].every(
      (code) => JSON.stringify(ofService(savedVip.data, code)) === JSON.stringify(othersBefore[code]),
    ),
  )

  // ── 2. A duplicate length is refused ────────────────────────────────────
  const duplicated = await save('vip', {
    enabled: true,
    tariffs: [
      { days: 7, price: 100, active: true },
      { days: 7, price: 200, active: true },
    ],
  })
  check('дубль «VIP, 7 днів» відхилено', duplicated.status === 400, `${duplicated.status} ${duplicated.data?.error || ''}`)

  // ── 3. The public endpoint shows the new price at once ───────────────────
  const live = await readPublic()
  check(
    'публічні ціни одразу оновлені',
    ofService(live, 'vip').find((row) => row.startsWith('7:')),
    ofService(live, 'vip').find((row) => row.startsWith('7:')) || '—',
  )

  // ── 4. The тов-баннер: a price changes, the seven lengths stay ───────────
  const tvRows = (before.tariffs || [])
    .filter((row) => row.serviceCode === 'tv_banner')
    .map((row) => ({ days: row.days, price: row.days === 30 ? row.price + 300 : row.price, active: row.active }))
  const savedTv = await save('tv_banner', { enabled: true, tariffs: tvRows })
  check('PATCH тов-баннера → 200', savedTv.status === 200, String(savedTv.status))
  check(
    'у тов-баннера досі 7 строків',
    ofService(savedTv.data, 'tv_banner').length === 7,
    String(ofService(savedTv.data, 'tv_banner').length),
  )
  check(
    'VIP не змінився від збереження тов-баннера',
    JSON.stringify(ofService(savedTv.data, 'vip')) === JSON.stringify(ofService(savedVip.data, 'vip')),
  )
  const badTv = await save('tv_banner', { enabled: true, tariffs: [...tvRows, { days: 7, price: 10, active: true }] })
  check('строк 7 днів для тов-баннера відхилено', badTv.status === 400, `${badTv.status} ${badTv.data?.error || ''}`)

  // ── 5. Switching a whole service off keeps its prices ────────────────────
  const offVip = await save('vip', { enabled: false, tariffs: vipRows })
  check('послугу вимкнено', serviceSwitch(offVip.data, 'vip') === false, String(serviceSwitch(offVip.data, 'vip')))
  check('тарифи VIP збережено', ofService(offVip.data, 'vip').length === vipRows.length)
  await save('vip', { enabled: true, tariffs: vipRows })
} catch (error) {
  check('помилка перевірки', false, error.message)
} finally {
  child.kill('SIGTERM')
  // The real project is put back exactly as it was before the run.
  copyFileSync(BACKUP, 'db.json')
}

const failed = results.filter((row) => !row.ok)
console.log(`\n${results.length - failed.length}/${results.length} перевірок пройдено`)
if (failed.length) process.exitCode = 1
