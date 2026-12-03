// ── КРОК 06 · 07 — ОСНОВНА ІНФОРМАЦІЯ Й ВАРТІСТЬ — ПРИЙМАЛЬНА ПЕРЕВІРКА ──
//
//   node scripts/banner-form-info-price-check.mjs
//
// Завдання, частина 6: у картці банера з’являються два блоки — «Основна
// інформація» (назва, посилання й зведення вже обраного) і «Вартість
// розміщення» (базова ціна · знижка · разом із прайсу «Ціни та знижки»).
// Ця перевірка доводить те, на що власник спирається, коли бачить суму:
//
//   1. ГРОШІ. Сім днів — це тариф 7 днів, а не 14: дві дати, набрані з різницею
//      в кілька секунд, не мають коштувати наступного тарифу (хвилина допуску в
//      termDaysForWindow). Десять днів рахуються за 14-денний тариф — і блок
//      каже про це словами. Індивідуальна сума перемагає тариф, а та сама сума,
//      набрана вдруге, індивідуальною не стає. Без дат, без прайсу й із
//      минулим строком блок не вигадує «0 ₴», а називає причину.
//
//   2. ЩО НАМАЛЬОВАНО (esbuild + react-dom/server, справжні компоненти,
//      справжнє рекламне місце з db.json): у блоці 06 рівно два поля (назва й
//      посилання) і зведення з чотирьох рядків — сторінка словами пікера, місце
//      з розташуванням, розмір місця, файл із його пікселями; у блоці 07 —
//      базова, знижка, разом і рівно одне поле (індивідуальна сума).
//
//   3. ФОРМА ЦІЛА: обидва блоки всередині неї, «Назва банера» й «Посилання
//      банера» існують рівно один раз (жодного дубля полів), старого поля
//      «Вартість, грн» немає, дат — дві.
//
// Нічого не пише в базу: перевірка читає db.json і рендерить компоненти.

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)
const url = (file) => pathToFileURL(resolve(ROOT, file)).href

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

const db = JSON.parse(readFileSync('db.json', 'utf8'))
const { bannerTerms } = await import(url('src/lib/bannerPricing.js'))
const { buildAdSlotRegistry } = await import(url('src/lib/adSlotRegistry.js'))
const draftLib = await import(url('src/features/admin/bannerAds/bannerFormDraft.js'))
const { emptyDraft, priceViewOfDraft, slotOfDraft, sizeGuardOf } = draftLib
const { toInputMoment } = await import(url('src/lib/bannerSchedule.js'))

const pricing = bannerTerms(db)
const terms = pricing.terms
const days7 = terms.find((t) => t.days === 7)
const days14 = terms.find((t) => t.days === 14)

console.log('\n1. Гроші: базова ціна, знижка, разом')
const now = Date.now()
const in7 = (extra) => ({
  ...emptyDraft(),
  startsAt: toInputMoment(now),
  endsAt: toInputMoment(now + 7 * 24 * 3600 * 1000 + 60 * 1000),
  ...extra,
})

const seven = priceViewOfDraft(in7({}), terms, now)
check('7 днів знаходять тариф 7 днів', seven.termDays === 7, `${seven.termDays}`)
check('базова ціна = 900 ₴', seven.baseLabel === '900 ₴', seven.baseLabel)
check('без акції знижки немає', !seven.hasDiscount && seven.discountLabel === '0 ₴', seven.discountLabel)
check('разом = базова', seven.finalLabel === seven.baseLabel, seven.finalLabel)

const ten = priceViewOfDraft(
  { ...in7({}), endsAt: toInputMoment(now + 10 * 24 * 3600 * 1000 + 60 * 1000) },
  terms,
  now
)
check('10 днів рахуються за 14-денний тариф', ten.termDays === 14, `${ten.termDays}`)
check('і про це сказано', /найближчий строк/i.test(ten.note), ten.note)
check('власний період названо числом (10 дн.)', ten.days === 10, `${ten.days}`)
check('ціна 14 днів = 1800 ₴', ten.baseLabel === days14.basePriceLabel, ten.baseLabel)

const manual = priceViewOfDraft(in7({ price: '500' }), terms, now)
check('індивідуальна сума перемагає тариф', manual.isManual && manual.finalLabel === '500 ₴', manual.finalLabel)
check('знижка тоді = база − сума', manual.discount === days7.basePrice - 500, `${manual.discount}`)
check('відсоток знижки названо', manual.percent === Math.round(((days7.basePrice - 500) / days7.basePrice) * 100), `${manual.percent}`)

const same = priceViewOfDraft(in7({ price: String(days7.finalPrice) }), terms, now)
check('та сама сума — не індивідуальна ціна', !same.isManual, String(same.isManual))

const noDates = priceViewOfDraft(emptyDraft(), terms, now)
check('без дат ціни немає — і це видно (priced=false)', noDates.priced === false)
check('без дат є підказка, а не 0 ₴ як ціна', /Строк показу не визначено/i.test(noDates.note), noDates.note)

const noTerms = priceViewOfDraft(in7({}), [], now)
check('порожній прайс не вигадує ціну', noTerms.priced === false && /не задано жодного строку/i.test(noTerms.note))

const past = priceViewOfDraft(
  { ...emptyDraft(), startsAt: toInputMoment(now + 5 * 86400000), endsAt: toInputMoment(now - 86400000) },
  terms,
  now
)
check('строк, що вже минув, названо саме так', past.expired && /вже минув/i.test(past.note), past.note)

const ran = priceViewOfDraft(
  { ...emptyDraft(), startsAt: toInputMoment(now - 20 * 86400000), endsAt: toInputMoment(now - 3 * 86400000) },
  terms,
  now
)
check('період, що вже пройшов, усе ще має свою ціну (17 дн. → тариф)', ran.priced && ran.termDays === 30, `${ran.termDays}`)

console.log('\n2. Справжні місця й справжній рендер')
const registry = buildAdSlotRegistry({ rows: Array.isArray(db.adSlots) ? db.adSlots : [] })
const drawnKeys = new Set(['home_top', 'catalog', 'listing_inline', 'shop_top'])
const slot = registry.slots.find((one) => drawnKeys.has(one.key)) || registry.slots[0]
const guard = sizeGuardOf(slotOfDraft(registry.slots, slot.key))
check('місце має свій розмір', guard.width > 0 && guard.height > 0, `${guard.width}×${guard.height}`)

const bundleDir = mkdtempSync(join(tmpdir(), 'task6-'))
const entry = join(bundleDir, 'entry.jsx')
writeFileSync(
  entry,
  `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import BannerInfoFields from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerInfoFields.jsx'))}
import BannerPricingBlock from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerPricingBlock.jsx'))}
import BannerFormPanel from ${JSON.stringify(resolve(ROOT, 'src/features/admin/bannerAds/BannerFormPanel.jsx'))}
const draw = (el) => renderToStaticMarkup(<MemoryRouter>{el}</MemoryRouter>)
export const info = (props) => draw(<BannerInfoFields {...props} />)
export const price = (props) => draw(<BannerPricingBlock {...props} />)
export const panel = (props) => draw(<BannerFormPanel {...props} />)
`
)
const bundleFile = resolve(ROOT, 'tmp/.banner-info-price-bundle.mjs')
await build({
  entryPoints: [entry],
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

const draft = in7({ title: 'Знижка на бокси', href: '/catalog?category=boxes' })
const infoHtml = ui.info({
  draft,
  setField: () => {},
  errors: {},
  pageSummary: { label: 'Каталог · Бокси', path: '/catalog?category=boxes' },
  slot,
  sizeGuard: guard,
})
const priceHtml = ui.price({ draft, pricing, now, setField: () => {}, error: '' })

const has = (html, needle) => html.includes(needle)
check('блок 06 названо «Основна інформація»', has(infoHtml, 'Основна інформація'))
check('блок 06 має одне поле назви й одне посилання', (infoHtml.match(/id="[^"]*"/g) || []).length === 2)
check('блок 06 показує сторінку, місце, розмір і файл', ['Сторінка', 'Місце', 'Розмір', 'Файл'].every((w) => has(infoHtml, w)))
check('у зведенні — справжнє ім’я сторінки', has(infoHtml, 'Каталог · Бокси'))
check('у зведенні — справжнє ім’я місця', has(infoHtml, slot.name.replace(/&/g, '&amp;')))
check('без файлу сказано «не завантажено»', has(infoHtml, 'не завантажено'))

check('блок 07 названо «Вартість розміщення»', has(priceHtml, 'Вартість розміщення'))
check('блок 07 показує базову, знижку й разом', ['Базова вартість', 'Знижка', 'Разом'].every((w) => has(priceHtml, w)))
check('блок 07 показує суму з прайсу', has(priceHtml, days7.basePriceLabel))
check('блок 07 має лише одне поле — індивідуальну суму', (priceHtml.match(/type="number"/g) || []).length === 1)
check('блок 07 не має поля розміру', !has(priceHtml, 'width="') && !/Ширина, px/.test(priceHtml))

const panelHtml = ui.panel({ bannerId: '' })
check('форма містить обидва нові блоки', has(panelHtml, 'Крок 06 · Основна інформація') && has(panelHtml, 'Крок 07 · Вартість розміщення'))
check('форма містить блок строку показу', has(panelHtml, 'Крок 08 · Строк показу'))
// Counted by the LABEL, not by the words: the publish checklist below the form
// quotes the validator («Назва банера обов’язкова.»), and a plain substring count
// would read that sentence as a second input.
check(
  'поле «Назва банера» у формі рівно одне',
  (panelHtml.match(/Назва банера<\/label>/g) || []).length === 1,
  `${(panelHtml.match(/Назва банера<\/label>/g) || []).length}`
)
check('поле «Посилання банера» у формі рівно одне', (panelHtml.match(/Посилання банера/g) || []).length === 1)
check('старого поля «Вартість, грн» більше немає', !has(panelHtml, 'Вартість, грн'))
check('немає другого поля дат', (panelHtml.match(/type="datetime-local"/g) || []).length === 2)

console.log('\n3. Акція з прайсу: базова → знижка → разом')
const promoTerms = [
  {
    days: 7,
    label: '7 днів',
    planId: 'site_banner-7',
    basePrice: 900,
    basePriceLabel: '900 ₴',
    finalPrice: 750,
    finalPriceLabel: '750 ₴',
    discountAmount: 150,
    discountLabel: '150 ₴',
    discountPercent: 17,
    hasDiscount: true,
    promotionTitle: 'Знижка 17% на банери',
  },
]
const promo = priceViewOfDraft(in7({}), promoTerms, now)
check('акція дає знижку', promo.hasDiscount && promo.discount === 150, `${promo.discount}`)
check('разом = ціна зі знижкою', promo.finalLabel === '750 ₴', promo.finalLabel)
check('відсоток названо', promo.percent === 17, `${promo.percent}`)

const promoHtml = ui.price({ draft: in7({}), pricing: { ...pricing, terms: promoTerms }, now, setField: () => {} })
check('у блоці видно знижку й разом', promoHtml.includes('− 150 ₴') && promoHtml.includes('750 ₴'))
check('у блоці названо акцію', promoHtml.includes('Знижка 17% на банери'))

const offHtml = ui.price({ draft: in7({}), pricing: { ...pricing, enabled: false }, now, setField: () => {} })
check('вимкнена послуга попереджає', offHtml.includes('вимкнено в «Цінах та'))

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
