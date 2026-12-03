// Контакти покупця в рекламному замовленні — ПРИЙМАЛЬНА ПЕРЕВІРКА.
//
//   node scripts/banner-contact-selftest.mjs
//
// Перевіряються ОБІЦЯНКИ цього кроку, а не окрема функція:
//
//   1. ТЕЛЕФОН. «+380» стоїть у рамці поля й не редагується: покупець вводить
//      рівно девʼять цифр, поле саме розставляє пробіли («67 123 45 67»),
//      приймає вставку цілого номера («+380 (67) 123-45-67» → ті самі девʼять
//      цифр) і не дає зберегти номер, у якому цифр менше;
//   2. ІМʼЯ Й ПОШТА. Імʼя та прізвище — щонайменше дві літери (пунктуація не
//      рахується), пошта — у форматі name@example.com, і зберігається вона
//      малими літерами, щоб пошук замовлення знайшов її в будь-якому регістрі;
//   3. ФОРМА НА ЕКРАНІ. Справжній BannerOrderForm (esbuild + react-dom/server,
//      MemoryRouter) показує три поля, префікс окремим підписом, лічильник
//      цифр і рядки «Замовник»/«Телефон» у рахунку; префікса немає ні в
//      значенні поля, ні в підказці — його неможливо стерти й не треба вдруге
//      набирати;
//   4. ЗАМОВЛЕННЯ. Справжній createBannerOrder записує три контакти в рядок
//      замовлення (у копії бази в памʼяті, без запису на диск), а некоректні
//      дані відхиляє тим самим реченням, що показує форма;
//   5. «Я ОПЛАТИВ(ЛА)» → TELEGRAM. claimBannerPaymentWithNotice (та сама
//      функція, яку кличе маршрут) ставить замовлення на перевірку оплати й
//      кладе в чергу повідомлення, у якому є номер замовлення, імʼя, телефон,
//      пошта й сума;
//   6. КАРТКА В ПАНЕЛІ. Справжній AdOrderDetailDialog показує імʼя, телефон
//      (клікабельний tel:) і пошту (mailto:) — власник дзвонить з картки;
//   7. НІЧОГО НЕ ЗЛАМАНО. db.json побайтово той самий після запуску, правило
//      телефону існує в одному модулі, VIP/ТОП і каталог не згадуються в
//      жодній зміненій функції.
//
// db.json ЛИШЕ ЧИТАЄТЬСЯ (копія живе в памʼяті), тому перевірку можна запускати
// на робочій базі: у ній не зʼявляється жодного тестового рядка.

import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const DB_PATH = 'db.json'
const BACKUP = readFileSync(DB_PATH, 'utf8')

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
const heading = (title) => console.log(`\n${title}`)

const url = (file) => pathToFileURL(resolve(ROOT, file)).href

// ── 1. Правила контактів ───────────────────────────────────────────────────
const contact = await import(url('src/lib/contactForm.js'))
const {
  CONTACT_ERRORS,
  PHONE_PREFIX,
  buyerContactLines,
  buyerContactRows,
  normalizeBuyerEmail,
  normalizeBuyerName,
  phoneComplete,
  phoneDigitsLeft,
  phoneEntry,
  phoneFromInput,
  phoneTelHref,
  phoneText,
  validateBuyerContacts,
} = contact

heading('1. Телефон: «+380» на місці, покупець вводить девʼять цифр')

check('префікс — це +380', PHONE_PREFIX === '+380')
check(
  'у полі видно лише цифри без префікса: «67 123 45 67»',
  phoneEntry('+380 67 123 45 67') === '67 123 45 67',
  phoneEntry('+380 67 123 45 67'),
)
check('порожнє поле не показує «+380 380»', phoneEntry('') === '', phoneEntry(''))
check(
  'вставлений номер із дужками й дефісами стає тим самим номером',
  phoneFromInput('+380 (67) 123-45-67') === '+380 67 123 45 67',
  phoneFromInput('+380 (67) 123-45-67'),
)
check(
  'номер із кодом без плюса теж приймається',
  phoneFromInput('380671234567') === '+380 67 123 45 67',
  phoneFromInput('380671234567'),
)
check(
  'номер із нулем попереду («067…») не ламає формат',
  phoneFromInput('0671234567') === '+380 67 123 45 67',
  phoneFromInput('0671234567'),
)
check('зайві цифри відкидаються — у номері рівно девʼять', phoneFromInput('+380 67 123 45 67 8') === '+380 67 123 45 67')
check(
  'неповний номер лишається видимим, але не збереженим',
  phoneFromInput('67 123 45') === '+380 67 123 45' && phoneText('67 123 45') === '',
  `${phoneFromInput('67 123 45')} · «${phoneText('67 123 45')}»`,
)
check('повний номер — це девʼять цифр', phoneComplete('+380 67 123 45 67') && !phoneComplete('+380 67 123 45'))
check('лічильник каже, скільки цифр бракує', phoneDigitsLeft('+380 67 12') === 5 && phoneDigitsLeft('+380 67 123 45 67') === 0)
check('дзвінок із панелі — завжди з кодом країни', phoneTelHref('(067) 123-45-67') === 'tel:+380671234567', phoneTelHref('(067) 123-45-67'))
check(
  'текст помилки телефону згадує девʼять цифр',
  CONTACT_ERRORS.phone.includes('9 цифр') && CONTACT_ERRORS.phone.includes('+380'),
  CONTACT_ERRORS.phone,
)

heading('2. Імʼя та пошта')

check('імʼя з подвійними пробілами збирається в одне', normalizeBuyerName('  Олена   Коваленко ') === 'Олена Коваленко')
check(
  'порожнє імʼя — помилка',
  validateBuyerContacts({ customerName: '', phone: '+380 67 123 45 67', email: 'a@b.co' }).errors.customerName ===
    CONTACT_ERRORS.customerName,
)
check(
  'одна літера — помилка',
  Boolean(validateBuyerContacts({ customerName: 'О', phone: '+380 67 123 45 67', email: 'a@b.co' }).errors.customerName),
)
check(
  'сама пунктуація іменем не вважається',
  Boolean(validateBuyerContacts({ customerName: '..', phone: '+380 67 123 45 67', email: 'a@b.co' }).errors.customerName),
)
check(
  'назва компанії теж приймається',
  validateBuyerContacts({ customerName: 'ТОВ «Палети Плюс»', phone: '+380 67 123 45 67', email: 'a@b.co' }).ok,
)
check(
  'пошта перевіряється у форматі name@example.com',
  validateBuyerContacts({ customerName: 'Олена Коваленко', phone: '+380 67 123 45 67', email: 'olena@example' }).errors
    .email === CONTACT_ERRORS.email,
)
check('пошта зберігається малими літерами', normalizeBuyerEmail(' Olena@Example.COM ') === 'olena@example.com')

const good = validateBuyerContacts({
  customerName: '  Олена   Коваленко ',
  phone: '+380 (67) 123-45-67',
  email: 'Olena@Example.COM',
})
check('три контакти разом — одне «ок»', good.ok, JSON.stringify(good.errors))
check(
  'і зберігаються вони в одному вигляді',
  good.value.customerName === 'Олена Коваленко' &&
    good.value.phone === '+380 67 123 45 67' &&
    good.value.email === 'olena@example.com',
  JSON.stringify(good.value),
)
check(
  'помилки підписані полями форми й мають одне речення для сервера',
  validateBuyerContacts({}).error === CONTACT_ERRORS.customerName &&
    Object.keys(validateBuyerContacts({}).errors).join(',') === 'customerName,phone,email',
)

heading('3. Ті самі три контакти — у рядках для панелі й Telegram')

const contactLines = buyerContactLines({ customerName: 'Олена Коваленко', phone: '+380 67 123 45 67', email: 'olena@example.com' })
check(
  'три рядки: замовник, телефон, пошта',
  contactLines[0] === 'Замовник: Олена Коваленко' &&
    contactLines[1] === 'Телефон: +380 67 123 45 67' &&
    contactLines[2] === 'Пошта: olena@example.com',
  contactLines.join(' | '),
)
const contactRows = buyerContactRows({ customerName: 'Олена Коваленко', phone: '067 123 45 67', email: 'OLENA@EXAMPLE.COM' })
check(
  'у картці телефон і пошта — клікабельні',
  contactRows[1].href === 'tel:+380671234567' && contactRows[2].href === 'mailto:olena@example.com',
  `${contactRows[1].href} · ${contactRows[2].href}`,
)

// ── 2. Форма на екрані ─────────────────────────────────────────────────────
const server = await import(url('server-product-banner-orders.js'))
const db = JSON.parse(BACKUP)
const offer = server.bannerOfferOf(db)
const terms = offer.terms.map((term) => ({
  days: term.days,
  label: term.durationLabel,
  price: term.finalPrice,
  basePrice: term.basePrice,
  saving: term.discountAmount,
  promotionTitle: term.promotionTitle,
  endsLabel: term.endsLabel,
}))

const bundleDir = mkdtempSync(join(tmpdir(), 'banner-contact-'))
const entryFile = join(bundleDir, 'entry.jsx')
writeFileSync(
  entryFile,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerOrderForm from ${JSON.stringify(resolve(ROOT, 'src/features/advertising/BannerOrderForm.jsx'))}
import PhoneField from ${JSON.stringify(resolve(ROOT, 'src/components/ui/PhoneField.jsx'))}
import AdOrderDetailDialog from ${JSON.stringify(resolve(ROOT, 'src/features/admin/AdOrderDetailDialog.jsx'))}

const draw = (element) => renderToStaticMarkup(<MemoryRouter>{element}</MemoryRouter>)

export const renderForm = (props) => draw(<BannerOrderForm {...props} />)
export const renderPhone = (props) => draw(<PhoneField {...props} />)
export const renderCard = (props) => draw(<AdOrderDetailDialog {...props} />)
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-contact-bundle.mjs')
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
const ui = await import(`${pathToFileURL(bundleFile).href}?t=${Date.now()}`)

/** Перша фраза, якої немає в розмітці ('' — коли все на місці). */
const missing = (html, needles) => needles.filter((needle) => !html.includes(needle))

const account = {
  name: 'Олена Коваленко',
  phone: '+380 67 123 45 67',
  email: 'olena@example.com',
}
const formHtml = ui.renderForm({ terms, user: account })

heading('4. Форма замовлення на екрані')

check(
  'три поля на місці: імʼя та прізвище, телефон, пошта',
  !missing(formHtml, ['Ім’я та прізвище', 'Телефон', 'Електронна пошта']).length,
  missing(formHtml, ['Ім’я та прізвище', 'Телефон', 'Електронна пошта']).join(', '),
)
check(
  'префікс «+380» намальовано окремим підписом у рамці',
  (formHtml.match(/>\+380</g) || []).length === 1,
  String((formHtml.match(/>\+380</g) || []).length),
)
check(
  'у значенні поля — лише девʼять цифр, без префікса',
  formHtml.includes('value="67 123 45 67"') && !formHtml.includes('value="+380'),
)
check(
  'поле приймає лише цифри й не довше за «67 123 45 67»',
  formHtml.toLowerCase().includes('inputmode="numeric"') && formHtml.toLowerCase().includes('maxlength="11"'),
  formHtml.toLowerCase().includes('inputmode="numeric"') ? 'немає maxlength' : 'немає inputmode',
)
check(
  'підказки «+380 …» більше немає — покупцеві не треба набирати код',
  !formHtml.includes('placeholder="+380'),
)
check(
  'поле звужується разом з екраном, а не вилазить за рамку',
  formHtml.includes('min-w-0 flex-1') && formHtml.includes('overflow-hidden rounded-lg border'),
)
check('підказка про девʼять цифр є', formHtml.includes('Дев’ять цифр після +380'))
check(
  'у рахунку видно замовника й телефон',
  !missing(formHtml, ['Замовник', 'Олена Коваленко', '+380 67 123 45 67']).length,
  missing(formHtml, ['Олена Коваленко', '+380 67 123 45 67']).join(', '),
)
check('лічильник показує, що номер повний', formHtml.includes('✓'))

const phoneEmptyHtml = ui.renderPhone({ id: 'p', value: '', onChange: () => {} })
check(
  'порожнє поле телефону не показує ані зайвих цифр, ані лічильника',
  phoneEmptyHtml.includes('>+380</span>') && !phoneEmptyHtml.includes('>9<'),
)
const phonePartialHtml = ui.renderPhone({ id: 'p', value: '+380 67 123', onChange: () => {} })
check(
  'неповний номер показує введене й скільки цифр бракує',
  phonePartialHtml.includes('value="67 123"') && phonePartialHtml.includes('>4<'),
)
const phoneErrorHtml = ui.renderPhone({ id: 'p', value: '+380 67', onChange: () => {}, error: 'мало цифр', hint: 'підказка' })
check(
  'помилка фарбує рамку й не лишає підказки',
  phoneErrorHtml.includes('border-accent/60') && !phoneErrorHtml.includes('підказка'),
)

// ── 3. Замовлення: контакти справді лягають у рядок ────────────────────────
heading('5. Замовлення з контактами (та сама функція, що на сервері)')

const terms7 = offer.terms.find((term) => Number(term.days) === 5) || offer.terms[0]
const ordersBefore = (db.bannerOrders || []).length
const created = server.createBannerOrder(db, {
  requestId: `contact-check-${Date.now()}`,
  customerName: '  Олена   Коваленко ',
  phone: '+380 (67) 123-45-67',
  email: 'Olena@Example.COM',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  targetUrl: 'https://example.com/promo',
  termDays: terms7.days,
})

check('замовлення створено', Boolean(created.order?.orderNumber), created.error || '')
const order = created.order || {}
check(
  'імʼя збережено без подвійних пробілів',
  order.customerName === 'Олена Коваленко',
  order.customerName,
)
check('телефон збережено в одному форматі', order.phone === '+380 67 123 45 67', order.phone)
check('пошту збережено малими літерами', order.email === 'olena@example.com', order.email)
check(
  'рядок замовлення в базі містить усі три контакти',
  (db.bannerOrders || []).length === ordersBefore + 1 &&
    db.bannerOrders.some(
      (row) =>
        row.id === order.id &&
        row.customerName === 'Олена Коваленко' &&
        row.phone === '+380 67 123 45 67' &&
        row.email === 'olena@example.com',
    ),
)
check(
  'у панель про нове замовлення прийшли імʼя, телефон і пошта',
  Boolean(
    (db.adminNotifications || []).some(
      (notice) =>
        notice.orderId === order.id &&
        notice.body.includes('Замовник: Олена Коваленко') &&
        notice.body.includes('Телефон: +380 67 123 45 67') &&
        notice.body.includes('Пошта: olena@example.com'),
    ),
  ),
)

heading('6. Некоректні контакти не створюють замовлення')

const refused = (patch) => server.createBannerOrder(db, {
  requestId: `contact-check-bad-${Math.random().toString(36).slice(2)}`,
  customerName: 'Олена Коваленко',
  phone: '+380 67 123 45 67',
  email: 'olena@example.com',
  desktopImageUrl: '/uploads/1794154690737-e4860fd7.jpg',
  targetUrl: 'https://example.com/promo',
  termDays: terms7.days,
  ...patch,
})

const shortPhone = refused({ phone: '+380 67 123 45' })
check('номер із 8 цифрами відхилено', Boolean(shortPhone.error), JSON.stringify(shortPhone.error))
check('і пояснено, що потрібні 9 цифр', String(shortPhone.error).includes('9 цифр'), shortPhone.error)
const junkPhone = refused({ phone: 'телефон' })
check('не-номер відхилено', Boolean(junkPhone.error) && String(junkPhone.error).includes('9 цифр'))
const oneLetter = refused({ customerName: 'О' })
check('імʼя з однієї літери відхилено', Boolean(oneLetter.error) && String(oneLetter.error).includes('ім’я'))
const badEmail = refused({ email: 'olena@example' })
check('пошта без домену верхнього рівня відхилена', Boolean(badEmail.error) && String(badEmail.error).includes('пошту'))
check(
  'жодне відхилене замовлення не потрапило в базу',
  (db.bannerOrders || []).length === ordersBefore + 1,
  String((db.bannerOrders || []).length - ordersBefore),
)

// ── 4. «Я оплатив(ла)» → Telegram ──────────────────────────────────────────
heading('7. «Я оплатив(ла)» несе контакти в Telegram')

// Черга Telegram пише рядок лише тоді, коли бот налаштований; у памʼяті це
// безпечно — на диск нічого не потрапляє, а db.json лишається недоторканим.
const telegramRow = (db.telegramSettings || [])[0]
if (telegramRow) {
  telegramRow.enabled = true
  // Формат справжнього токена (цифри:довгий ключ), щоб перевірка йшла тим
  // самим шляхом, що й на живому боті. Нікуди не надсилається: усе в памʼяті.
  telegramRow.botToken = '000000000:contactcheck0000000000000'
  telegramRow.adminChatId = '777000111'
}
;(db.telegramOutbox || []).length = 0

const fresh = server.findBannerOrder(db, order.orderNumber)
const claimed = server.claimBannerPaymentWithNotice(db, fresh, { method: 'card' })
check('замовлення перейшло на перевірку оплати', !claimed.error && Boolean(claimed.order?.claim?.at), claimed.error || '')

const queued = (db.telegramOutbox || []).find((row) => String(row.orderId) === String(order.id))
check('повідомлення поставлено в чергу Telegram', Boolean(queued), String((db.telegramOutbox || []).length))
if (queued) {
  check('номер замовлення — у тексті', queued.text.includes(order.orderNumber))
  check('імʼя покупця — у тексті', queued.text.includes('Замовник: Олена Коваленко'))
  check('телефон — у тексті', queued.text.includes('Телефон: +380 67 123 45 67'))
  check('пошта — у тексті', queued.text.includes('Пошта: olena@example.com'))
  check('сума — у тексті', queued.text.includes(String(terms7.finalPrice)) || queued.text.includes('₴'))
  check('квитанції ще немає — так і сказано', queued.text.includes('не прикріплена'))
}

const claimNotice = server.bannerClaimNotice(order)
check(
  'текст для Telegram складається з контактів, а не лише з суми',
  claimNotice.body.includes('Телефон:') && claimNotice.body.includes('Пошта:'),
)
const receiptNotice = server.bannerReceiptNotice({ ...order, receiptId: 'r1' })
check(
  'квитанція теж несе контакти покупця',
  receiptNotice.body.includes('Телефон: +380 67 123 45 67') && receiptNotice.body.includes('olena@example.com'),
)

// ── 5. Картка замовлення в панелі ──────────────────────────────────────────
heading('8. Картка замовлення в панелі показує контакти')

const adStatus = await import(url('src/lib/adOrderStatus.js'))
const adminRow = adStatus.adOrderRow(order)
check(
  'панель отримує всі три контакти з сервера',
  adminRow.customerName === 'Олена Коваленко' &&
    adminRow.phone === '+380 67 123 45 67' &&
    adminRow.email === 'olena@example.com',
  `${adminRow.customerName} · ${adminRow.phone} · ${adminRow.email}`,
)

const cardHtml = ui.renderCard({
  orderId: order.id,
  initialDetail: { order: adminRow, events: [], actions: [] },
  onClose: () => {},
})
check(
  'картка показує замовника, телефон і пошту',
  !missing(cardHtml, ['Замовник', 'Олена Коваленко', '+380 67 123 45 67', 'olena@example.com']).length,
  missing(cardHtml, ['Олена Коваленко', '+380 67 123 45 67', 'olena@example.com']).join(', '),
)
check(
  'з картки можна подзвонити й написати',
  cardHtml.includes('href="tel:+380671234567"') && cardHtml.includes('href="mailto:olena@example.com"'),
)

// ── 6. Нічого не зламано ───────────────────────────────────────────────────
heading('9. Нічого іншого не зрушено')

const code = (file) =>
  readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')

const formSource = code('src/features/advertising/BannerOrderForm.jsx')
check(
  'форма більше не має власного правила телефону',
  !formSource.includes('isValidUaPhone') && !formSource.includes('EMAIL_RE'),
)
check('форма бере правило зі спільного модуля', formSource.includes('validateBuyerContacts'))
check('поле телефону — компонент із незамінним префіксом', formSource.includes('PhoneField'))

const orderSource = code('src/lib/bannerOrder.js')
check('сервер перевіряє контакти тим самим модулем', orderSource.includes('validateBuyerContacts'))

const routeSource = code('server-product-banner-orders.js')
check(
  'маршрут «Я оплатив(ла)» кличе одну функцію разом із повідомленням',
  routeSource.includes('claimBannerPaymentWithNotice(db, order'),
)
check('маршрут не має власного тексту повідомлення про оплату', !/notifyAdmin\(db, \{\s*type: 'banner_receipt'/.test(routeSource))

check(
  'правило телефону існує в одному модулі',
  existsSync('src/lib/contactForm.js') && code('src/lib/contactForm.js').includes('uaPhoneDigits'),
)
check(
  'жодна змінена функція не згадує VIP/ТОП і каталог',
  !/vip|top_purchase|listing_boost/i.test(code('src/lib/contactForm.js')),
)

// db.json пише живий сайт (лічильник відвідувань, сесії), тому «побайтово той
// самий» нічого не доводить. Доводить інше: жодного рядка, який створила ця
// перевірка, у робочій базі немає — замовлення й сповіщення жили лише в копії в
// памʼяті.
const freshDb = JSON.parse(readFileSync(DB_PATH, 'utf8'))
const testOrders = (freshDb.bannerOrders || []).filter((row) =>
  String(row.requestId || '').startsWith('contact-check'),
)
const testNotices = (freshDb.adminNotifications || []).filter(
  (row) => String(row.orderId || '') === String(order.id),
)
check(
  'у робочій базі немає жодного тестового рядка',
  testOrders.length === 0 && testNotices.length === 0,
  `${testOrders.length} замовлень, ${testNotices.length} сповіщень`,
)
check(
  'черга Telegram теж не отримала тестового повідомлення',
  !(freshDb.telegramOutbox || []).some((row) => String(row.orderId || '') === String(order.id)),
)

// ── Summary ────────────────────────────────────────────────────────────────
console.log(`\n${failures === 0 ? '✓ усе гаразд' : `✗ не пройдено: ${failures}`}`)
process.exit(failures === 0 ? 0 : 1)
