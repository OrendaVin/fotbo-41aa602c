// The receipt upload of a card payment: what the site accepts and what it
// refuses, checked against the running server.
//
//   node tmp/receipt-upload-check.mjs
//
// db.json is copied and put back, and the files this check writes into
// public/uploads are deleted at the end.
import { spawn } from 'child_process'
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync } from 'fs'

const PORT = process.env.CHECK_PORT || 4233
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const backup = readFileSync(DB_PATH, 'utf8')
const before = new Set(readdirSync('public/uploads'))

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const server = spawn('node', ['server.js'], {
  env: { ...process.env, PORT: String(PORT), TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'ignore', 'pipe'],
})
let serverErrors = ''
server.stderr.on('data', (chunk) => (serverErrors += chunk.toString()))

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
)
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')
const HTML = Buffer.from('<html><script>alert(1)</script></html>')
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')

async function send(token, body, name, type) {
  const form = new FormData()
  form.append('file', new Blob([body], { type }), name)
  const response = await fetch(`${BASE}/api/me/payments/receipt`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

try {
  for (let i = 0; i < 80; i += 1) {
    try {
      const probe = await fetch(`${BASE}/api/tariffs/plans`)
      if (probe.ok) break
    } catch (error) {
      /* not up yet */
    }
    await sleep(300)
  }

  const challenge = await (await fetch(`${BASE}/api/captcha`)).json()
  const registered = await fetch(`${BASE}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Тест Квитанції',
      email: `receipt.${Date.now()}@example.com`,
      password: 'MarketTest2026',
      phone: '+380 (67) 111 22 33',
      captchaId: challenge.id,
      captchaAnswer: '1',
    }),
  }).then((r) => r.json())
  const token = registered?.token
  check('акаунт покупця створено', Boolean(token))

  const png = await send(token, PNG, 'receipt.png', 'image/png')
  check('PNG прийнято', png.status === 200 && /^\/uploads\/[\w.-]+\.png$/.test(png.body?.url || ''), JSON.stringify(png.body))
  check(
    'сервер відповідає справжнім типом файлу',
    png.body?.mimeType === 'image/png',
    String(png.body?.mimeType)
  )

  const pdf = await send(token, PDF, 'receipt.pdf', 'application/pdf')
  check('PDF прийнято', pdf.status === 200, JSON.stringify(pdf.body))
  check('тип PDF визначено з байтів', pdf.body?.mimeType === 'application/pdf', String(pdf.body?.mimeType))

  const forged = await send(token, HTML, 'receipt.png', 'image/png')
  check(
    'HTML під виглядом .png відхилено',
    forged.status === 400,
    `${forged.status} ${JSON.stringify(forged.body)}`
  )

  const gif = await send(token, GIF, 'receipt.gif', 'image/gif')
  check('GIF відхилено (формат не з правил сайту)', gif.status === 400, `${gif.status} ${JSON.stringify(gif.body)}`)

  const renamed = await send(token, PDF, 'receipt.jpg', 'image/jpeg')
  check('PDF під імʼям .jpg відхилено', renamed.status === 400, `${renamed.status} ${JSON.stringify(renamed.body)}`)

  const big = await send(token, Buffer.alloc(11 * 1024 * 1024, 1), 'big.png', 'image/png')
  check('файл понад 10 МБ відхилено', big.status === 400, `${big.status} ${JSON.stringify(big.body).slice(0, 120)}`)

  const anonymous = await send('', PNG, 'receipt.png', 'image/png')
  check('без входу в акаунт завантаження закрито', anonymous.status === 401, String(anonymous.status))

  console.log('')
  console.log(failures ? `ПРОВАЛЕНО: ${failures}` : 'УСІ ПЕРЕВІРКИ ПРОЙДЕНО')
  if (failures && serverErrors) console.log('server stderr:', serverErrors.slice(-800))
} catch (error) {
  failures += 1
  console.log(`  ✗ перевірка впала: ${error?.message || error}`)
  if (serverErrors) console.log('server stderr:', serverErrors.slice(-1000))
} finally {
  try {
    server.kill('SIGTERM')
  } catch {
    /* already gone */
  }
  writeFileSync(DB_PATH, backup)
  // Everything this check wrote into the uploads folder goes away again.
  for (const name of readdirSync('public/uploads')) {
    if (before.has(name)) continue
    if (!existsSync(`public/uploads/${name}`)) continue
    unlinkSync(`public/uploads/${name}`)
  }
  process.exit(failures ? 1 : 0)
}
