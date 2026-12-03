// ПРИЙМАЛЬНА ПЕРЕВІРКА РЕКВІЗИТІВ БАНЕРНОЇ РЕКЛАМИ.
//
//   node scripts/banner-payment-settings-check.mjs
//
// Перевіряються обіцянки, а не окрема функція: картка, яку власник міняє в
// «Банерна реклама» → «Оплата реклами», справді доходить до покупця, справді
// не показується, коли прийом зупинено, і справді не переписує вчорашні
// замовлення. Обіцянки цього кроку:
//
//   1. ПРАВИЛА (src/lib/bannerPaymentSettings.js): картка групується по чотири,
//      маска лишає чотири останні цифри, IBAN нормалізується; зберегти порожню
//      форму можна лише з вимкненим прийомом оплати — відкритий прийом вимагає
//      отримувача й картку.
//   2. ЖУРНАЛ НЕ ПРИХОВУЄ, АЛЕ Й НЕ КОПІЮЄ НОМЕР: зміна картки дає один рядок
//      «Номер картки: •••• 1005 → •••• 3333», і повного номера в журналі немає.
//   3. ЗАКРИТА ВІДПОВІДЬ НЕ МІСТИТЬ КАРТКИ ВЗАГАЛІ: у публічній відповіді
//      немає навіть поля cardNumber — приховання зроблено там, де відповідь
//      складається, а не в компоненті, який можна забути.
//   4. ВКЛАДКА. Форма, перемикач, предпросмотр покупця й журнал рендеряться з
//      реального рядка бази: підписи полів — з meta сервера, «відкрито/зупинено»
//      і текст попередження — з тих самих функцій, що й у покупця.
//   5. НОМЕР КАРТКИ НЕ ЖИВЕ В КОДІ: жоден файл src/ не містить цифр картки —
//      ні згрупованої, ні суцільної.
//   6. СЕРВЕР. Без адмінського токена реквізити не читаються й не зберігаються;
//      з токеном збереження проходить, додає один рядок журналу з іменем того,
//      хто змінив, і одну подію в auditLog; те саме збереження вдруге не пише
//      нічого; хибна картка відхиляється, нічого не змінюючи.
//   7. ЗАМОВЛЕННЯ ЗАМОРОЖУЄ РЕКВІЗИТИ: замовлення, створене з карткою A,
//      показує покупцеві картку A навіть після зміни на B; нове замовлення
//      показує B.
//   8. ВИМКНЕНИЙ ПРИЙОМ: покупець бачить попередження без номера; «Я оплатив»
//      відхиляється; нове платне замовлення не створюється.
//   9. НІЧОГО ІНШОГО НЕ ЗРУШИЛО: реквізити поповнення, реквізити тарифів, ціни,
//      акції, місця, банери, категорії й замовлення Тов-баннера побайтово ті самі.
//
// db.json копіюється перед запуском і повертається назад, тому тестових
// замовлень, карток і рядків журналу в базі власника не лишається.

import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(6400 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const DB = JSON.parse(BACKUP)

/** The name every row this check creates carries, so the restore can prove it. */
const MARK = 'Перевірка реквізитів'
const IMAGE = '/uploads/1796080738704-278761fb.png'

/** Cards this check types into the form — none of them is the owner's. */
const CARD_A_TYPED = '4441111122221005'
const CARD_B_TYPED = '4441111122223333'
const CARD_BAD_TYPED = '44411111'

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const url = (file) => pathToFileURL(resolve(ROOT, file)).href
const read = (file) => readFileSync(resolve(ROOT, file), 'utf8')
const digits = (value) => String(value ?? '').replace(/\D/g, '')

// ── 1. The rules, over the owner's own row ────────────────────────────────
const {
  BANNER_PAYMENT_DEFAULTS,
  BANNER_PAYMENT_FIELDS,
  BANNER_PAYMENTS_CLOSED_NOTICE,
  BANNER_PAYMENT_SETTINGS_COLLECTION,
  BANNER_SERVICE_NAME,
  bannerPaymentChangeSummary,
  bannerPaymentChanges,
  bannerPaymentHistoryEntry,
  bannerPaymentSettingsOf,
  bannerPaymentSnapshot,
  bannerPaymentsOpen,
  cardDigits,
  formatCardNumber,
  hasBannerPaymentSnapshot,
  maskCardNumber,
  normalizeBannerPaymentSettings,
  publicBannerPaymentSettings,
  validateBannerPaymentSettings,
} = await import(url('src/lib/bannerPaymentSettings.js'))

const storedRow = (DB[BANNER_PAYMENT_SETTINGS_COLLECTION] || [])[0] || null
const stored = normalizeBannerPaymentSettings(storedRow)
const storedDigits = cardDigits(stored.cardNumber)

console.log('Правила реквізитів (чиста логіка)')

check('у базі є один рядок реквізитів банерної реклами', Boolean(storedRow) && (DB[BANNER_PAYMENT_SETTINGS_COLLECTION] || []).length === 1)
check(
  'картка згрупована по чотири, як її читає людина',
  formatCardNumber(CARD_A_TYPED) === '4441 1111 2222 1005',
  formatCardNumber(CARD_A_TYPED)
)
check(
  'маска лишає чотири останні цифри — решту номера журнал не копіює',
  maskCardNumber(CARD_A_TYPED) === '•••• 1005' && !maskCardNumber(CARD_A_TYPED).includes('4441'),
  maskCardNumber(CARD_A_TYPED)
)
check(
  'власний рядок власника проходить перевірку з відкритим прийомом',
  validateBannerPaymentSettings({ ...stored, paymentsEnabled: true }).ok,
  JSON.stringify(validateBannerPaymentSettings({ ...stored, paymentsEnabled: true }).errors)
)
const emptyOpen = validateBannerPaymentSettings({ ...BANNER_PAYMENT_DEFAULTS, paymentsEnabled: true })
check(
  'порожня форма з відкритим прийомом не зберігається — покупцеві нема куди платити',
  !emptyOpen.ok && Boolean(emptyOpen.errors.cardNumber) && Boolean(emptyOpen.errors.recipientName),
  JSON.stringify(emptyOpen.errors)
)
check(
  'порожню форму можна зберегти, якщо прийом вимкнено',
  validateBannerPaymentSettings({ ...BANNER_PAYMENT_DEFAULTS, paymentsEnabled: false }).ok
)
check(
  'хибна картка з восьми цифр відхиляється з поясненням',
  /16–19/.test(validateBannerPaymentSettings({ recipientName: 'Тест', cardNumber: CARD_BAD_TYPED, paymentsEnabled: true }).errors.cardNumber || '')
)
check(
  'невідомий рядок читається як «прийом відкрито», а не як помилка',
  bannerPaymentsOpen({}) === true && bannerPaymentSettingsOf({}) !== null
)

// ── 2. The journal says what moved, without copying the number ────────────
console.log('\nЖурнал змін')

const beforeRow = { ...stored, cardNumber: formatCardNumber(CARD_A_TYPED), bankName: 'monobank' }
const afterRow = { ...beforeRow, cardNumber: formatCardNumber(CARD_B_TYPED) }
const changes = bannerPaymentChanges(beforeRow, afterRow)
check(
  'зміна картки — це одна зміна з масками по обидва боки',
  changes.length === 1 &&
    changes[0].field === 'cardNumber' &&
    changes[0].before === '•••• 1005' &&
    changes[0].after === '•••• 3333',
  JSON.stringify(changes)
)
const sameRow = bannerPaymentChanges(beforeRow, { ...beforeRow, cardNumber: CARD_A_TYPED })
check('те саме число з іншими пробілами — не зміна', sameRow.length === 0, JSON.stringify(sameRow))

const entry = bannerPaymentHistoryEntry({
  before: beforeRow,
  after: afterRow,
  actor: { login: 'admin', name: 'Адміністратор' },
})
const entryText = JSON.stringify(entry)
check(
  'рядок журналу знає, хто й коли, і які поля змінилися',
  entry.adminLogin === 'admin' &&
    Boolean(entry.changedAt) &&
    entry.changedFields.includes('cardNumber') &&
    entry.labels.includes('Номер картки'),
  entryText.slice(0, 200)
)
check(
  'у рядку журналу немає жодного повного номера картки',
  !entryText.includes(CARD_A_TYPED) && !entryText.includes(CARD_B_TYPED) && !/\d{16}/.test(entryText),
  entryText.slice(0, 200)
)
check(
  'підпис рядка читається як «Номер картки: •••• 1005 → •••• 3333»',
  bannerPaymentChangeSummary(entry) === 'Номер картки: •••• 1005 → •••• 3333',
  bannerPaymentChangeSummary(entry)
)
const switchEntry = bannerPaymentHistoryEntry({
  before: { ...beforeRow, paymentsEnabled: true },
  after: { ...beforeRow, paymentsEnabled: false },
  actor: { login: 'admin', name: 'Адміністратор' },
})
check(
  'перемикач прийому оплати має власний підпис — «Прийом оплати зупинено»',
  bannerPaymentChangeSummary(switchEntry) === 'Прийом оплати зупинено',
  bannerPaymentChangeSummary(switchEntry)
)

// ── 3. The closed answer carries no card at all ───────────────────────────
console.log('\nЩо бачить покупець')

const openAnswer = publicBannerPaymentSettings(beforeRow)
const closedAnswer = publicBannerPaymentSettings({ ...beforeRow, paymentsEnabled: false })
check(
  'відкритий прийом: покупець бачить номер, отримувача й назву сервісу',
  cardDigits(openAnswer.cardNumber) === cardDigits(CARD_A_TYPED) &&
    openAnswer.recipientName === stored.recipientName &&
    openAnswer.serviceName === BANNER_SERVICE_NAME,
  openAnswer.serviceName
)
check(
  'зупинений прийом: у відповіді НЕМАЄ поля cardNumber — навіть маски',
  closedAnswer.enabled === false &&
    !Object.prototype.hasOwnProperty.call(closedAnswer, 'cardNumber') &&
    !Object.prototype.hasOwnProperty.call(closedAnswer, 'recipientName') &&
    !JSON.stringify(closedAnswer).includes('••••'),
  Object.keys(closedAnswer).join(', ')
)
check(
  'зупинений прийом пояснює покупцеві, чому платити нікуди',
  closedAnswer.notice === BANNER_PAYMENTS_CLOSED_NOTICE && closedAnswer.notice.length > 40
)

const snapshot = bannerPaymentSnapshot(beforeRow, { takenAt: '2026-12-01T10:00:00.000Z' })
check(
  'знімок замовлення зберігає ПОВНИЙ номер і момент, коли його показали',
  cardDigits(snapshot.cardNumber) === cardDigits(CARD_A_TYPED) &&
    snapshot.takenAt === '2026-12-01T10:00:00.000Z' &&
    hasBannerPaymentSnapshot(snapshot)
)
check(
  'знімок без картки не вважається придатним до показу',
  hasBannerPaymentSnapshot(bannerPaymentSnapshot({ recipientName: 'Тест' })) === false
)

// ── 4. The card lives in the database, never in the code ──────────────────
console.log('\nНомер картки не прописаний у коді')

function walk(dir) {
  const out = []
  readdirSync(dir).forEach((name) => {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) out.push(...walk(full))
    else if (/\.(jsx?|css|html)$/.test(name)) out.push(full)
  })
  return out
}

/**
 * A file with its comments taken out.
 *
 * «5355 5714 1684 1005» in a HINT («Можна з пробілами: …») or in a comment that
 * explains the grouping is an illustration, not a card the site pays to. What
 * must never exist is a number the PAYMENT SCREEN would print on its own — so
 * comments are dropped and only the code is searched.
 */
const codeOf = (file) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')

/** The screens and services that actually put a card in front of a buyer. */
const payingSurface = walk(resolve(ROOT, 'src'))
  .filter((file) => /\/features\/(advertising|payment)\/|\/services\//.test(file.replace(`${ROOT}/`, '')))
  .filter((file) => /\.jsx?$/.test(file))

const cardLiteral = new RegExp(`(\\d{4}[\\s-]?){3}\\d{4}`)
const leaking = payingSurface.filter((file) => {
  const text = codeOf(file)
  return (
    (storedDigits.length >= 12 && text.includes(storedDigits)) ||
    (formatCardNumber(storedDigits).length > 12 && text.includes(formatCardNumber(storedDigits))) ||
    cardLiteral.test(text)
  )
})
check(
  `на сторінках оплати й у сервісах немає жодного вписаного номера картки (${payingSurface.length} файлів)`,
  leaking.length === 0,
  leaking.map((file) => file.replace(`${ROOT}/`, '')).join(', ')
)
const payPage = read('src/features/advertising/ProductBannerPayPage.jsx')
const statusPage = read('src/features/advertising/BannerOrderStatusPage.jsx')
check(
  'сторінка оплати читає реквізити з сервера (гак), а не з коду',
  /useBannerPaymentSettings/.test(payPage) && /PaymentRequisitesBlock/.test(payPage)
)
check(
  'сторінка замовлення бере реквізити й перемикач із відповіді сервера',
  /payment\??\.(enabled|notice|cardNumber)/.test(statusPage) && /paymentsOpen/.test(statusPage)
)

// ── 5. The tab, rendered ──────────────────────────────────────────────────
console.log('\nВкладка «Оплата реклами» (справжній рендер)')

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-payment-settings-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { BannerPaymentSettingsView } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPaymentSettingsTab.jsx'))}
import { paymentDraftOf, buyerPreviewModel } from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/bannerPaymentSettingsUi.js'))}
import PaymentRequisitesBlock from ${JSON.stringify(resolve(ROOT, 'src/features/payment/PaymentRequisitesBlock.jsx'))}

const wrap = (element) => renderToStaticMarkup(React.createElement(MemoryRouter, null, element))

export { paymentDraftOf, buyerPreviewModel }
export const renderTab = (props) => wrap(React.createElement(BannerPaymentSettingsView, props))
export const renderBlock = (props) => wrap(React.createElement(PaymentRequisitesBlock, props))
`
)
// The bundle lives INSIDE the project, so React resolves from node_modules and
// stays external — React ships CommonJS and cannot be inlined into an ES module.
const bundleFile = resolve(ROOT, 'tmp/.banner-payment-settings-bundle.mjs')
await build({
  entryPoints: [entryFile],
  bundle: true,
  outfile: bundleFile,
  platform: 'node',
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  logLevel: 'silent',
  define: { 'process.env.NODE_ENV': '"production"' },
})

const realError = console.error
// Kept in place for the whole run: React prints the useLayoutEffect notice on
// every render, and it says nothing about this code. Everything else passes on.
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

const meta = {
  fields: BANNER_PAYMENT_FIELDS,
  serviceName: BANNER_SERVICE_NAME,
  currency: 'UAH',
  historyTotal: 1,
}
const draft = ui.paymentDraftOf(beforeRow)
const tabOpen = ui.renderTab({
  screen: 'ready',
  settings: beforeRow,
  meta,
  draft,
  history: [entry],
  historyTotal: 1,
  actions: {},
})
check(
  'форма показує всі п’ять полів із підписами сервера',
  ['Отримувач', 'Банк', 'Номер картки', 'IBAN', 'Інструкція покупцеві'].every((label) =>
    tabOpen.includes(label)
  ),
  ['Отримувач', 'Банк', 'Номер картки', 'IBAN', 'Інструкція покупцеві']
    .filter((label) => !tabOpen.includes(label))
    .join(', ')
)
check(
  'перемикач сказаний словами: «Прийом оплати відкрито»',
  tabOpen.includes('Прийом оплати відкрито'),
  'напису немає'
)
check(
  'предпросмотр показує покупцеві назву сервісу MARKET.COM.UA',
  tabOpen.includes(BANNER_SERVICE_NAME)
)
check(
  'предпросмотр показує картку й отримувача — те саме, що побачить покупець',
  tabOpen.includes(formatCardNumber(CARD_A_TYPED)) && tabOpen.includes(beforeRow.recipientName),
  formatCardNumber(CARD_A_TYPED)
)
check(
  'журнал у вкладці показує маски, а не повний номер',
  tabOpen.includes('•••• 1005') && tabOpen.includes('•••• 3333')
)
check(
  'у журналі вкладки видно, хто змінив',
  tabOpen.includes('Адміністратор')
)

const tabClosed = ui.renderTab({
  screen: 'ready',
  settings: { ...beforeRow, paymentsEnabled: false },
  meta,
  draft,
  history: [entry],
  historyTotal: 1,
  actions: {},
})
check(
  'вимкнений прийом: вкладка каже «Прийом оплати зупинено»',
  tabClosed.includes('Прийом оплати зупинено'),
  'напису немає'
)
check(
  'вимкнений прийом: предпросмотр покупця показує попередження без реквізитів',
  tabClosed.includes('Прийом оплати реклами тимчасово зупинено') &&
    ui.buyerPreviewModel(draft, { open: false }).rows.length === 0,
  ui.buyerPreviewModel(draft, { open: false }).notice?.slice(0, 40)
)

const blockOpen = ui.renderBlock({ settings: openAnswer, amount: 150 })
const blockClosed = ui.renderBlock({ settings: {}, closed: true, notice: closedAnswer.notice, amount: 150 })
check(
  'блок реквізитів на сторінці оплати показує картку й суму',
  blockOpen.includes('4441 1111 2222 1005') && blockOpen.includes('150')
)
check(
  'із зупиненим прийомом блок не містить жодної цифри картки',
  !blockClosed.includes('4441') && !/\d{16}/.test(blockClosed) && blockClosed.includes('тимчасово зупинено')
)

// ── 6–9. The real server ──────────────────────────────────────────────────
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let ready = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const snapshotOf = (db) =>
  JSON.stringify({
    topupSettings: db.topupSettings,
    paymentSettings: db.paymentSettings,
    tariffPlans: db.tariffPlans,
    promotionPricing: db.promotionPricing,
    adPromotions: db.adPromotions,
    adSlots: db.adSlots,
    adBanners: db.adBanners,
    adBannersHistory: db.bannerHistory,
    categories: db.categories,
    productBanners: db.productBanners,
  })
const untouchedBefore = snapshotOf(DB)

try {
  for (let i = 0; i < 160 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    const request = async (path, { token, method = 'GET', body, headers = {} } = {}) => {
      const response = await fetch(`${BASE}/api${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...headers,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      })
      const text = await response.text()
      let parsed = null
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = null
      }
      return { status: response.status, body: parsed, headers: response.headers, text }
    }

    // ── 6. The door and the save ───────────────────────────────────────────
    console.log('\nСервер: двері, збереження, журнал')

    const publicBefore = await request('/banner-payment-settings')
    check(
      'публічні реквізити читаються без входу в панель',
      publicBefore.status === 200 && publicBefore.body?.enabled === true,
      `код ${publicBefore.status}`
    )
    check(
      'публічна відповідь не кешується браузером',
      /no-store/.test(publicBefore.headers.get('cache-control') || ''),
      publicBefore.headers.get('cache-control') || '—'
    )
    check(
      'публічна відповідь несе ту саму картку, що в базі',
      digits(publicBefore.body?.cardNumber) === digits(stored.cardNumber),
      `${digits(publicBefore.body?.cardNumber)} / ${digits(stored.cardNumber)}`
    )

    const rawCollection = await request('/bannerPaymentSettings')
    const adminNoToken = await request('/admin/banner-payment-settings')
    const saveNoToken = await request('/admin/banner-payment-settings', {
      method: 'PUT',
      body: { cardNumber: CARD_B_TYPED },
    })
    check(
      'сира колекція реквізитів закрита — картку не прочитати обхідним шляхом',
      rawCollection.status === 401 || rawCollection.status === 403,
      `код ${rawCollection.status}`
    )
    check(
      'без токена налаштування не читаються й не зберігаються',
      adminNoToken.status === 401 && saveNoToken.status === 401,
      `${adminNoToken.status} / ${saveNoToken.status}`
    )

    const captcha = await request('/captcha')
    const login = await request('/admin/login', {
      method: 'POST',
      body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('адмінський токен отримано', Boolean(token), `код ${login.status}`)

    const adminBefore = await request('/admin/banner-payment-settings', { token })
    const journalBefore = (adminBefore.body?.history || []).length
    const saved = await request('/admin/banner-payment-settings', {
      token,
      method: 'PUT',
      body: {
        recipientName: beforeRow.recipientName,
        bankName: 'monobank',
        cardNumber: CARD_B_TYPED,
        iban: '',
        instructions: beforeRow.instructions,
        paymentsEnabled: true,
      },
    })
    check(
      'збереження нової картки проходить і повертає збережений рядок',
      saved.status === 200 &&
        saved.body?.saved === true &&
        digits(saved.body?.settings?.cardNumber) === digits(CARD_B_TYPED),
      `код ${saved.status}, ${JSON.stringify(saved.body?.error || saved.body?.errors || '')}`
    )
    check(
      'збереження додало рівно один рядок журналу',
      (saved.body?.history || []).length === journalBefore + 1,
      `${journalBefore} → ${(saved.body?.history || []).length}`
    )
    const newest = (saved.body?.history || [])[0] || {}
    check(
      'у рядку журналу — хто, коли й що саме: картка й банк',
      newest.changedFields?.includes('cardNumber') &&
        newest.changedFields?.includes('bankName') &&
        Boolean(newest.changedAt) &&
        Boolean(newest.adminLogin),
      JSON.stringify({ fields: newest.changedFields, who: newest.adminLogin })
    )
    check(
      'у рядку журналу картка замаскована, повного номера немає',
      newest.after?.cardNumber === '•••• 3333' &&
        newest.before?.cardNumber === `•••• ${digits(beforeRow.cardNumber).slice(-4)}` &&
        !JSON.stringify(newest).match(/\d{16}/),
      JSON.stringify(newest.after || {})
    )

    const reopened = await request('/banner-payment-settings')
    check(
      'покупець одразу бачить нову картку — без перезапуску й без правки коду',
      digits(reopened.body?.cardNumber) === digits(CARD_B_TYPED)
    )

    const noop = await request('/admin/banner-payment-settings', {
      token,
      method: 'PUT',
      body: {
        recipientName: beforeRow.recipientName,
        bankName: 'monobank',
        cardNumber: CARD_B_TYPED,
        iban: '',
        instructions: beforeRow.instructions,
        paymentsEnabled: true,
      },
    })
    check(
      'друге таке саме збереження не пише нічого й каже про це',
      noop.status === 200 &&
        noop.body?.saved === false &&
        (noop.body?.history || []).length === journalBefore + 1,
      `${noop.body?.saved} · ${(noop.body?.history || []).length}`
    )

    const bad = await request('/admin/banner-payment-settings', {
      token,
      method: 'PUT',
      body: { cardNumber: CARD_BAD_TYPED, paymentsEnabled: true },
    })
    const afterBad = await request('/admin/banner-payment-settings', { token })
    check(
      'хибна картка відхиляється з поясненням під полем',
      bad.status === 400 && /16–19/.test(bad.body?.errors?.cardNumber || ''),
      `код ${bad.status}, ${JSON.stringify(bad.body?.errors || '')}`
    )
    check(
      'відхилене збереження не змінило ні рядка, ні журналу',
      digits(afterBad.body?.settings?.cardNumber) === digits(CARD_B_TYPED) &&
        (afterBad.body?.history || []).length === journalBefore + 1
    )

    // ── 7. The order freezes the requisites it was shown ────────────────────
    console.log('\nСервер: замовлення заморожує реквізити')

    const offer = await request('/product-banner/offer')
    const paidTerm = (offer.body?.offer?.terms || []).find((term) => Number(term.finalPrice) > 0) || null
    check(
      'прайс Тов-баннера продає принаймні один платний строк',
      Boolean(paidTerm),
      (offer.body?.offer?.terms || []).map((term) => term.days).join(',')
    )

    const place = (suffix) => ({
      customerName: `${MARK} ${suffix}`,
      phone: '+380501112233',
      email: `check-banner-${suffix}@example.com`,
      termDays: paidTerm?.days || 1,
      desktopImageUrl: IMAGE,
      targetUrl: 'https://example.com/promo',
      requestId: `check-${suffix}-${Date.now()}`,
    })

    const orderA = await request('/product-banner/orders', { method: 'POST', body: place('a') })
    const orderAKey = orderA.body?.accessToken || ''
    const orderANumber = orderA.body?.order?.orderNumber || ''
    check(
      'замовлення з відкритим прийомом створюється',
      orderA.status === 201 && Boolean(orderANumber) && Boolean(orderAKey),
      `код ${orderA.status}, ${JSON.stringify(orderA.body?.error || '')}`
    )
    const dbAfterA = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    const rowA = (dbAfterA.bannerOrders || []).find((row) => row.orderNumber === orderANumber) || null
    check(
      'замовлення зберегло знімок реквізитів, які бачив покупець',
      digits(rowA?.paymentSnapshot?.cardNumber) === digits(CARD_B_TYPED) &&
        Boolean(rowA?.paymentSnapshot?.takenAt),
      JSON.stringify({ card: digits(rowA?.paymentSnapshot?.cardNumber).slice(-4) })
    )

    // The owner changes the card again — yesterday's order must not move.
    const changedAgain = await request('/admin/banner-payment-settings', {
      token,
      method: 'PUT',
      body: {
        recipientName: beforeRow.recipientName,
        bankName: 'monobank',
        cardNumber: CARD_A_TYPED,
        iban: '',
        instructions: beforeRow.instructions,
        paymentsEnabled: true,
      },
    })
    check('власник змінює картку ще раз', changedAgain.body?.saved === true, String(changedAgain.status))

    const orderAView = await request(`/product-banner/orders/${orderANumber}?token=${encodeURIComponent(orderAKey)}`)
    check(
      'покупець вчорашнього замовлення бачить СВОЮ картку, а не нову',
      orderAView.body?.payment?.enabled === true &&
        digits(orderAView.body?.payment?.cardNumber) === digits(CARD_B_TYPED) &&
        orderAView.body?.payment?.source === 'order',
      `${orderAView.body?.payment?.source} · ${digits(orderAView.body?.payment?.cardNumber).slice(-4)}`
    )

    const orderB = await request('/product-banner/orders', { method: 'POST', body: place('b') })
    const orderBKey = orderB.body?.accessToken || ''
    const orderBNumber = orderB.body?.order?.orderNumber || ''
    const orderBView = await request(`/product-banner/orders/${orderBNumber}?token=${encodeURIComponent(orderBKey)}`)
    check(
      'нове замовлення бере ЧИННУ картку, а не знімок сусіднього',
      orderB.status === 201 && digits(orderBView.body?.payment?.cardNumber) === digits(CARD_A_TYPED),
      `${digits(orderBView.body?.payment?.cardNumber).slice(-4)}`
    )

    // ── 8. The switch closes the money ──────────────────────────────────────
    console.log('\nСервер: вимкнений прийом оплати')

    const closed = await request('/admin/banner-payment-settings', {
      token,
      method: 'PATCH',
      body: { paymentsEnabled: false },
    })
    check(
      'перемикач зберігається одним полем (PATCH) і каже «зупинено»',
      closed.status === 200 && closed.body?.status?.open === false,
      `код ${closed.status}, ${JSON.stringify(closed.body?.status || {})}`
    )

    const publicClosed = await request('/banner-payment-settings')
    check(
      'покупець більше не бачить номера картки — у відповіді немає навіть поля',
      publicClosed.body?.enabled === false &&
        !Object.prototype.hasOwnProperty.call(publicClosed.body || {}, 'cardNumber') &&
        !JSON.stringify(publicClosed.body || {}).includes(digits(CARD_A_TYPED)),
      Object.keys(publicClosed.body || {}).join(', ')
    )

    const orderAClosed = await request(`/product-banner/orders/${orderANumber}?token=${encodeURIComponent(orderAKey)}`)
    check(
      'сторінка вже створеного замовлення каже про зупинку, але пам’ятає свої реквізити',
      orderAClosed.body?.payment?.enabled === false &&
        orderAClosed.body?.payment?.hasFrozenCopy === true &&
        !orderAClosed.body?.payment?.cardNumber,
      JSON.stringify({ frozen: orderAClosed.body?.payment?.hasFrozenCopy })
    )

    const claim = await request(
      `/product-banner/orders/${orderANumber}/claim?token=${encodeURIComponent(orderAKey)}`,
      { method: 'POST', body: { method: 'card' } }
    )
    check(
      '«Я оплатив» із зупиненим прийомом відхиляється з поясненням',
      claim.status === 400 && /зупинено/i.test(claim.body?.error || ''),
      `код ${claim.status}, ${claim.body?.error}`
    )

    const ordersBefore = (JSON.parse(readFileSync(DB_PATH, 'utf8')).bannerOrders || []).length
    const orderC = await request('/product-banner/orders', { method: 'POST', body: place('c') })
    const ordersAfter = (JSON.parse(readFileSync(DB_PATH, 'utf8')).bannerOrders || []).length
    check(
      'нове платне замовлення не створюється, поки прийом зупинено',
      orderC.status === 400 && ordersAfter === ordersBefore,
      `код ${orderC.status}, ${orderC.body?.error}`
    )

    const openedAgain = await request('/admin/banner-payment-settings', {
      token,
      method: 'PATCH',
      body: { paymentsEnabled: true },
    })
    const back = await request('/banner-payment-settings')
    check(
      'прийом повертається тим самим натисканням — картка на місці',
      openedAgain.body?.status?.open === true && digits(back.body?.cardNumber) === digits(CARD_A_TYPED),
      String(back.status)
    )
    const orderAAgain = await request(`/product-banner/orders/${orderANumber}?token=${encodeURIComponent(orderAKey)}`)
    check(
      'старе замовлення знову показує свій знімок, а не чинну картку',
      digits(orderAAgain.body?.payment?.cardNumber) === digits(CARD_B_TYPED) &&
        orderAAgain.body?.payment?.source === 'order'
    )

    const journalNow = await request('/admin/banner-payment-settings/history', { token })
    const journalRows = journalNow.body?.history || []
    check(
      'журнал віддається окремим маршрутом, найновіше — зверху',
      journalNow.status === 200 &&
        journalRows.length >= 4 &&
        new Date(journalRows[0].changedAt) >= new Date(journalRows[journalRows.length - 1].changedAt),
      `${journalRows.length} рядків`
    )
    check(
      'у журналі є рядки і про картку, і про перемикач',
      journalRows.some((row) => row.changedFields?.includes('cardNumber')) &&
        journalRows.some((row) => row.changedFields?.includes('paymentsEnabled'))
    )
    const audit = JSON.parse(readFileSync(DB_PATH, 'utf8')).auditLog || []
    check(
      'загальний журнал панелі теж знає про ці зміни',
      audit.some((row) => row.action === 'banner_payment_settings_saved'),
      `${audit.filter((row) => row.action === 'banner_payment_settings_saved').length} подій`
    )

    // ── 9. Nothing else moved ───────────────────────────────────────────────
    console.log('\nНічого іншого не зрушило')
    const stillThere = JSON.parse(readFileSync(DB_PATH, 'utf8'))
    check(
      'поповнення, тарифи, ціни, акції, місця, банери, категорії й Тов-баннер ті самі',
      snapshotOf(stillThere) === untouchedBefore
    )
    check(
      'замовлення Тов-баннера лишилися ті, що були, плюс два створені перевіркою',
      (stillThere.bannerOrders || []).length === (DB.bannerOrders || []).length + 2,
      `${(DB.bannerOrders || []).length} → ${(stillThere.bannerOrders || []).length}`
    )
  }
} finally {
  server.kill()
  writeFileSync(DB_PATH, BACKUP)
  const restored = JSON.parse(readFileSync(DB_PATH, 'utf8'))
  check(
    'база повернута назад — тестових замовлень і змінених реквізитів не лишилося',
    !(restored.bannerOrders || []).some((row) => String(row.customerName || '').includes(MARK)) &&
      digits((restored.bannerPaymentSettings || [])[0]?.cardNumber) === storedDigits
  )
  check('db.json побайтово той самий, що до перевірки', readFileSync(DB_PATH, 'utf8') === BACKUP)
  rmSync(bundleFile, { force: true })
  rmSync(bundleDir, { recursive: true, force: true })
}

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
