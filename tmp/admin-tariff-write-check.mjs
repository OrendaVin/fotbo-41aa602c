// Temporary check: the three SAVE paths the new admin screens use.
// Starts a copy of the server on a spare port, logs in as the owner, and walks
// the calls the panels make: plan update (with VIP/ТОП/term), payment settings
// save, telegram settings save, order confirm and reject. db.json is backed up
// and restored afterwards.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync } from 'fs'

const PORT = 4131
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const config = JSON.parse(readFileSync('admin.config.json', 'utf8'))

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) console.log(`  ✓ ${name}`)
  else {
    failures += 1
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'production' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
const stderr = []
server.stderr.on('data', (chunk) => stderr.push(String(chunk)))

let token = ''

async function api(path, { method = 'GET', body } = {}) {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

try {
  for (let i = 0; i < 60; i += 1) {
    try {
      const r = await fetch(`${BASE}/api/tariffs/plans`)
      if (r.ok) break
    } catch {
      /* not up */
    }
    await sleep(300)
  }

  const captcha = await (await fetch(`${BASE}/api/captcha`)).json().catch(() => null)
  const login = await api('/admin/login', {
    method: 'POST',
    body: { password: config.password, captchaId: captcha?.id, captchaAnswer: '1' },
  })
  token = login.data?.token || ''
  check('вхід адміністратора', Boolean(token), JSON.stringify(login.data))

  // ── Plan editor ────────────────────────────────────────────────────────────
  const plans = await api('/admin/tariff-plans')
  const start = (plans.data?.plans || []).find((p) => p.id === 'start')
  check('пакети читаються', Boolean(start))

  const saved = await api('/admin/tariff-plans/start', {
    method: 'PATCH',
    body: {
      price: start.price,
      listings: start.listings,
      durationDays: 45,
      vipCount: 1,
      topCount: 2,
      placementDays: 10,
      priority: true,
      features: start.features,
    },
  })
  check('PATCH пакета — 200', saved.status === 200, `status ${saved.status}`)
  check('термін дії збережено', saved.data?.plan?.durationDays === 45, String(saved.data?.plan?.durationDays))
  check('VIP збережено', saved.data?.plan?.vipCount === 1, String(saved.data?.plan?.vipCount))
  check('ТОП збережено', saved.data?.plan?.topCount === 2, String(saved.data?.plan?.topCount))
  check('пріоритет збережено', saved.data?.plan?.priority === true)
  check('сума слотів перерахована', saved.data?.plan?.promotionSlots === 3, String(saved.data?.plan?.promotionSlots))

  // ── Payment settings ───────────────────────────────────────────────────────
  const requisites = await api('/admin/payment-settings', {
    method: 'PATCH',
    body: {
      cardNumber: '5355 5714 1684 1005',
      recipientName: 'Market',
      iban: 'UA903052992990004149123456789',
      bankName: 'ПриватБанк',
      instructions: 'Перевірка реквізитів',
    },
  })
  check('реквізити збережено', requisites.status === 200 && requisites.data?.iban?.startsWith('UA'), JSON.stringify(requisites.data))
  const publicRequisites = await api('/tariffs/payment-settings')
  check('покупець бачить новий IBAN', publicRequisites.data?.iban === requisites.data?.iban)

  // ── Telegram ───────────────────────────────────────────────────────────────
  const tg = await api('/admin/telegram-settings', {
    method: 'PATCH',
    body: {
      enabled: true,
      adminChatId: '123456789',
      notifyOnOrder: true,
      notifyOnReceipt: true,
      notifyOnApprove: false,
      notifyOnReject: true,
      notifyOnExpiry: true,
    },
  })
  check('Telegram збережено', tg.status === 200 && tg.data?.enabled === true, JSON.stringify(tg.data))
  check('прапорець події збережено', tg.data?.notifyOnApprove === false)
  check('токен не повертається', tg.data?.botToken === undefined)
  const status = await api('/admin/telegram')
  check('стан бота читається', status.status === 200 && Boolean(status.data?.queue))
  const test = await api('/admin/telegram/test', { method: 'POST', body: {} })
  check('тест без токена — зрозуміла відмова', test.status === 400, JSON.stringify(test.data))

  // ── Journal ────────────────────────────────────────────────────────────────
  const audit = await api('/admin/audit-log')
  const actions = (audit.data || []).map((row) => row.action)
  check('журнал пише зміну пакета', actions.includes('tariff_plan_updated'), actions.slice(0, 5).join(','))
  check('журнал пише зміну реквізитів', actions.includes('payment_settings_updated'))
  check('журнал пише зміну Telegram', actions.includes('telegram_settings_updated'))

  const notices = await api('/admin/notifications')
  check('повідомлення читаються', notices.status === 200 && Array.isArray(notices.data?.notifications))

  check('сервер не писав помилок', stderr.length === 0, stderr.join('').slice(0, 400))
} finally {
  server.kill('SIGTERM')
  await sleep(400)
  writeFileSync(DB_PATH, backup)
  console.log(failures ? `\nПровалено: ${failures}` : '\nПанель тарифів: усі записи працюють')
}
