// Temporary self-test for the security layer. Starts the real server on a spare
// port, exercises every guarded door, then cleans the test rows out of db.json.
import { readFileSync, writeFileSync, existsSync, unlinkSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
process.env.PORT = '3999'
const BASE = 'http://127.0.0.1:3999'

const results = []
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  — ${extra}` : ''}`)
}

const solve = (question) => {
  // The site's CAPTCHA is a checkbox («Я не робот»), so the answer is always 1.
  // An arithmetic question is still handled, in case the challenge changes back.
  const text = String(question || '')
  if (!/\d/.test(text)) return '1'
  const [a, op, b] = text.split(' ')
  return String(op === '×' ? Number(a) * Number(b) : Number(a) + Number(b))
}

const captcha = async () => {
  const res = await fetch(`${BASE}/api/captcha`)
  const data = await res.json()
  return { captchaId: data.id, captchaAnswer: solve(data.question) }
}

const post = (path, body, token) =>
  fetch(`${BASE}/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  })

const get = (path, token) =>
  fetch(`${BASE}/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })

await import('../server.js')
await new Promise((r) => setTimeout(r, 400))

const config = JSON.parse(readFileSync(join(root, 'admin.config.json'), 'utf8'))

// --- headers ---------------------------------------------------------------
const home = await fetch(`${BASE}/`)
check('CSP header present', Boolean(home.headers.get('content-security-policy')))
check('X-Frame-Options present', home.headers.get('x-frame-options') === 'SAMEORIGIN')
check('nosniff present', home.headers.get('x-content-type-options') === 'nosniff')
check('HSTS present', Boolean(home.headers.get('strict-transport-security')))
check('x-powered-by hidden', !home.headers.get('x-powered-by'))

// --- internal collections are closed --------------------------------------
check('GET /api/sessions is 404', (await get('/sessions')).status === 404)
check('GET /api/captchaChallenges is 404', (await get('/captchaChallenges')).status === 404)
check('GET /api/securityEvents is 404', (await get('/securityEvents')).status === 404)

// --- admin login -----------------------------------------------------------
check('admin login without captcha is 400', (await post('/admin/login', { password: config.password })).status === 400)
const badCaptcha = await post('/admin/login', { password: config.password, captchaId: 'nope', captchaAnswer: '1' })
check('admin login with forged captcha is 400', badCaptcha.status === 400)

const adminLogin = await post('/admin/login', { password: config.password, ...(await captcha()) })
const adminData = await adminLogin.json()
check('admin login with captcha is 200', adminLogin.status === 200, adminData.error || '')
const adminToken = adminData.token
check('admin token is signed', typeof adminToken === 'string' && adminToken.includes('.'))
check('admin schema reachable', (await get('/admin/schema', adminToken)).status === 200)
check('admin schema blocked without token', (await get('/admin/schema')).status === 401)
check('forged admin token rejected', (await get('/admin/schema', 'aaaa.bbbb')).status === 401)
check('private collection blocked without token', (await get('/carts')).status === 401)
check('private collection open with token', (await get('/carts', adminToken)).status === 200)

// --- visitor accounts ------------------------------------------------------
const email = `selftest-${Date.now()}@example.com`
const register = await post('/auth/register', {
  name: 'Тест Безпеки',
  email,
  password: 'secret123',
  ...(await captcha()),
})
const registerData = await register.json()
check('register with captcha is 201', register.status === 201, registerData.error || '')
const userToken = registerData.token
check('register never returns a hash', !JSON.stringify(registerData).includes('passwordBcrypt'))

check('me works with session', (await get('/auth/me', userToken)).status === 200)
check('me rejects a forged token', (await get('/auth/me', 'x.y')).status === 401)

const wrong = await post('/auth/login', { email, password: 'wrong-password', ...(await captcha()) })
check('wrong password is 401', wrong.status === 401)

const login = await post('/auth/login', { email, password: 'secret123', ...(await captcha()) })
check('correct login is 200', login.status === 200)
const loginData = await login.json()
check('login returns a signed token', typeof loginData.token === 'string' && loginData.token.includes('.'))

// --- receipts: the buyer's bank slip ---------------------------------------
// A receipt is the most sensitive file the shop holds: a bank slip with a name,
// a card and a sum on it. These checks walk the whole door — who may attach one,
// what may be attached, where it is stored, who may read it, and what the
// journal remembers afterwards.
const png1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8AAAwAB/AH3jXH1AAAAAElFTkSuQmCC',
  'base64'
)
const htmlBytes = Buffer.from('<html><body><script>alert(1)</script></body></html>', 'utf8')

const uploadFile = (path, token, { name, type, bytes }) => {
  const form = new FormData()
  form.append('file', new Blob([bytes], { type }), name)
  return fetch(`${BASE}/api${path}`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
}

// The receipt module on its own first: names, paths and magic bytes.
const receipts = await import('../server-receipts.js')
check(
  'a stored name never carries a folder',
  !receipts.receiptStorageName('../../evil.png').includes('/') &&
    receipts.receiptStorageName('../../evil.png').endsWith('.png')
)
check(
  'a stored name drops a forbidden extension',
  receipts.receiptStorageName('receipt.exe').endsWith('.exe') === false
)
check(
  'a hand-edited name cannot leave the folder',
  receipts.safeReceiptPath('/srv/storage/receipts', '../../../etc/passwd') ===
    '/srv/storage/receipts/passwd'
)
check('a missing name has no path', receipts.safeReceiptPath('/srv/storage/receipts', '') === null)
check('PNG is recognised by its bytes', receipts.detectReceiptType(png1x1) === 'image/png')
check(
  'PDF is recognised by its bytes',
  receipts.detectReceiptType(Buffer.from('%PDF-1.7\n')) === 'application/pdf'
)
check(
  'JPEG is recognised by its bytes',
  receipts.detectReceiptType(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00])) === 'image/jpeg'
)
check('HTML is recognised as nothing', receipts.detectReceiptType(htmlBytes) === '')

const orderRes = await post('/tariffs/orders', { planId: 'start' }, userToken)
const orderData = await orderRes.json()
const orderId = orderData.order?.id
check('an invoice can be created for the checks', orderRes.status === 201 && Boolean(orderId), orderData.error || '')

const strangerEmail = `selftest-stranger-${Date.now()}@example.com`
const strangerRes = await post('/auth/register', {
  name: 'Сторонній Тест',
  email: strangerEmail,
  password: 'secret123',
  ...(await captcha()),
})
const strangerToken = (await strangerRes.json()).token
check('a second account exists for the access checks', Boolean(strangerToken))

const slip = `/tariffs/orders/${orderId}/receipt`
check('the invoice is closed to anonymous', (await get(`/tariffs/orders/${orderId}`)).status === 403)
check('the invoice is closed to another account', (await get(`/tariffs/orders/${orderId}`, strangerToken)).status === 403)
check('the receipt is closed to anonymous', (await get(slip)).status === 403)
check('the receipt is closed to another account', (await get(slip, strangerToken)).status === 403)
check('the owner has no receipt before uploading', (await get(slip, userToken)).status === 404)
check(
  'another account cannot attach a slip',
  (await uploadFile(slip, strangerToken, { name: 'slip.png', type: 'image/png', bytes: png1x1 })).status === 403
)
check(
  'anonymous cannot attach a slip',
  (await uploadFile(slip, null, { name: 'slip.png', type: 'image/png', bytes: png1x1 })).status === 401
)

const exe = await uploadFile(slip, userToken, { name: 'receipt.exe', type: 'application/octet-stream', bytes: png1x1 })
check('an .exe is refused by its name', exe.status === 400)
const disguised = await uploadFile(slip, userToken, { name: 'receipt.png', type: 'image/png', bytes: htmlBytes })
const disguisedData = await disguised.json()
check('a .png that is really HTML is refused', disguised.status === 400, disguisedData.error || '')
const renamedPdf = await uploadFile(slip, userToken, { name: 'receipt.pdf', type: 'application/pdf', bytes: png1x1 })
check('a picture renamed to .pdf is refused', renamedPdf.status === 400)

const good = await uploadFile(slip, userToken, { name: 'kvytantsiya-100010.png', type: 'image/png', bytes: png1x1 })
const goodData = await good.json()
check('a real PNG is accepted', good.status === 201, goodData.error || '')
check('the stored type comes from the bytes', goodData.receipt?.mimeType === 'image/png')

const again = await uploadFile(slip, userToken, { name: 'kvytantsiya-100010.png', type: 'image/png', bytes: png1x1 })
const againData = await again.json()
check('the same slip sent twice is not duplicated', again.status === 200 && againData.reused === true)

const dbAfterUpload = JSON.parse(readFileSync(join(root, 'db.json'), 'utf8'))
const orderReceipts = (dbAfterUpload.orderReceipts || []).filter((r) => String(r.orderId) === String(orderId))
check('the order carries exactly one receipt', orderReceipts.length === 1, `${orderReceipts.length} rows`)
check(
  'the order is waiting for review, nothing is credited',
  (dbAfterUpload.tariffOrders || []).find((o) => String(o.id) === String(orderId))?.status === 'on_review'
)
const storedName = String(orderReceipts[0]?.fileName || '')
check(
  'the stored name is generated, not the uploaded one',
  Boolean(storedName) && !storedName.includes('kvytantsiya')
)
check(
  'the slip is stored outside the public folder',
  existsSync(join(root, 'storage', 'receipts', storedName)) &&
    !existsSync(join(root, 'public', 'uploads', storedName))
)
check(
  'the slip is not reachable as a static file',
  (await fetch(`${BASE}/storage/receipts/${storedName}`)).status === 404
)
check('the receipts table is not in the public API', (await get('/orderReceipts')).status === 401)

const ownerGet = await get(slip, userToken)
check('the owner can read his own slip', ownerGet.status === 200)
check(
  'the slip is served as an image',
  String(ownerGet.headers.get('content-type') || '').includes('image/png')
)
check('another account cannot read the slip', (await get(slip, strangerToken)).status === 403)
check('the panel can read the slip', (await get(slip, adminToken)).status === 200)

const auditList = await get('/admin/audit-log', adminToken)
const auditRows = await auditList.json()
const journal = Array.isArray(auditRows) ? auditRows : auditRows.rows || []
check(
  'the panel opening a slip is written to the journal',
  journal.some((r) => r.action === 'tariff_receipt_viewed' && String(r.entityId) === String(orderReceipts[0]?.id))
)
check('a refused upload is written to the journal', journal.some((r) => r.action === 'tariff_receipt_refused'))
check(
  'the journal never stores the slip itself',
  !JSON.stringify(journal).includes(storedName)
)

// --- lockout ---------------------------------------------------------------
let locked = 0
for (let i = 0; i < 6; i += 1) {
  const res = await post('/auth/login', { email, password: 'nope-nope', ...(await captcha()) })
  if (res.status === 429) locked += 1
}
check('account locks after repeated failures', locked > 0, `${locked} locked responses`)

// --- logout revokes --------------------------------------------------------
await post('/auth/logout', {}, userToken)
check('logout revokes the session', (await get('/auth/me', userToken)).status === 401)

// --- cleanup ---------------------------------------------------------------
const dbPath = join(root, 'db.json')
const db = JSON.parse(readFileSync(dbPath, 'utf8'))
const testOrderIds = new Set([String(orderId)])
const testOrderNumbers = new Set([String(orderData.order?.number || '')].filter(Boolean))
const testEmails = new Set([email, strangerEmail])

// The slip files this run wrote are deleted with the rows that named them: a
// check must not leave a bank slip (or a leftover HTML file) on disk.
for (const row of db.orderReceipts || []) {
  if (!testOrderIds.has(String(row.orderId))) continue
  const file = join(root, 'storage', 'receipts', String(row.fileName || ''))
  if (existsSync(file)) unlinkSync(file)
}
db.orderReceipts = (db.orderReceipts || []).filter((r) => !testOrderIds.has(String(r.orderId)))
db.tariffOrders = (db.tariffOrders || []).filter((r) => !testOrderIds.has(String(r.id)))
db.tariffOrderEvents = (db.tariffOrderEvents || []).filter((r) => !testOrderIds.has(String(r.orderId)))
db.adminNotifications = (db.adminNotifications || []).filter((r) => !testOrderIds.has(String(r.orderId)))
db.userNotifications = (db.userNotifications || []).filter((r) => !testOrderIds.has(String(r.orderId)))
db.auditLog = (db.auditLog || []).filter(
  (r) =>
    !testOrderIds.has(String(r.entityId)) &&
    !testOrderNumbers.has(String(r.details || '').split(' · ')[0])
)
db.users = (db.users || []).filter((u) => !testEmails.has(String(u.email || '')))
db.sessions = []
db.captchaChallenges = []
db.securityEvents = []
writeFileSync(dbPath, JSON.stringify(db, null, 2))

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
process.exit(failed.length ? 1 : 0)
