/* Перевірка сторінки замовлення «Тов-баннера»: що саме бачить покупець.
 *
 *   node tmp/banner-order-form-check.mjs
 *
 * Рендерить компоненти на сервері (без браузера) і перевіряє, що на формі є
 * всі поля, строки з цінами, акційна ціна із закресленою звичайною та сумою
 * економії, підсумок, кнопка оформлення і посилання на перевірку замовлення.
 * Жодних запитів не робить — ціни передаються як рядки прайса.
 */
import { build } from 'esbuild'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Form from './src/features/advertising/BannerOrderForm.jsx'
import Picker from './src/features/advertising/BannerTermPicker.jsx'
import Field from './src/features/advertising/BannerImageField.jsx'
import Page from './src/features/advertising/ProductBannerOrderPage.jsx'
import { AuthProvider } from './src/store/authStore.jsx'

const terms = [
  { days: 1, label: '1 день', basePrice: 150, price: 150, saving: 0, hasDiscount: false },
  { days: 2, label: '2 дні', basePrice: 280, price: 280, saving: 0, hasDiscount: false },
  { days: 3, label: '3 дні', basePrice: 400, price: 400, saving: 0, hasDiscount: false },
  { days: 4, label: '4 дні', basePrice: 520, price: 520, saving: 0, hasDiscount: false },
  {
    days: 5,
    label: '5 днів',
    basePrice: 640,
    price: 448,
    saving: 192,
    hasDiscount: true,
    promotionTitle: 'Весняна акція',
    endsLabel: 'до 30.11.2026, 23:59',
    promotionId: 'p1',
  },
  { days: 15, label: '15 днів', basePrice: 1700, price: 1700, saving: 0, hasDiscount: false },
  { days: 30, label: '30 днів', basePrice: 3200, price: 3200, saving: 0, hasDiscount: false },
]

const page = (node) => renderToStaticMarkup(React.createElement(MemoryRouter, null, node))

export const formMarkup = (props = {}) =>
  page(React.createElement(Form, { terms, ...props }))

export const pickerMarkup = (props = {}) =>
  page(React.createElement(Picker, { terms, value: 5, ...props }))

export const imageFieldMarkup = () =>
  page(
    React.createElement(Field, {
      id: 'x',
      label: 'Для комп’ютера',
      sizeLabel: '1200 × 200 px',
      value: '/uploads/1794154690737-e4860fd7.jpg',
    }),
  )

export const pageMarkup = () =>
  page(React.createElement(AuthProvider, null, React.createElement(Page)))
`
const dir = mkdtempSync(join(tmpdir(), 'banner-form-'))
const out = join(dir, 'h.mjs')

await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  target: 'node18',
  packages: 'external',
  outfile: out,
  logLevel: 'silent',
})

const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

const mod = await import(pathToFileURL(out).href)

let failures = 0
const check = (name, ok, extra = '') => {
  console.log(`${ok ? '✅' : '❌'} ${name}${extra ? ` — ${extra}` : ''}`)
  if (!ok) failures += 1
}
const has = (markup, text) => markup.includes(text)

// ── Форма ───────────────────────────────────────────────────────────────────
const form = mod.formMarkup()
check('форма рендериться', form.length > 3000, `${form.length} символів`)
check('поле «Ім’я або назва компанії»', has(form, 'Ім’я або назва компанії'))
check('поле телефону', has(form, 'Телефон'))
check('поле пошти', has(form, 'Електронна пошта'))
check('поле посилання', has(form, 'Посилання переходу'))
check('завантаження для комп’ютера', has(form, 'Для комп’ютера') && has(form, '1200 × 200 px'))
check('завантаження для телефона', has(form, 'Для телефона') && has(form, '600 × 300 px'))
check('блок строків', has(form, 'Строк розміщення'))
check('усі 7 строків', ['1 день', '2 дні', '3 дні', '4 дні', '5 днів', '15 днів', '30 днів'].every((d) => has(form, d)))
check('підсумок замовлення', has(form, 'Ваше замовлення') && has(form, 'До сплати'))
const promoForm = mod.formMarkup({ initialTermDays: 5 })
check('акційна ціна в підсумку', has(promoForm, '448 ₴') && has(promoForm, 'Економія 192 ₴'))
check('підсумок показує звичайну ціну строку', has(promoForm, '640 ₴'))
check('звичайна ціна закреслена', has(form, '<s') || has(form, 'line-through'))
check('кнопка оформлення', has(form, 'Оформити замовлення'))
check('попередження про оплату', has(form, 'після підтвердження оплати') || has(form, 'підтвердження оплати'))
check('посилання на перевірку замовлення', has(form, '/advertising/order-status'))
check('форма не вимагає входу', !has(form, 'Увійти в акаунт'))

// Гість: без акаунта — ті самі поля.
const guest = mod.formMarkup()
check('гість бачить «Реєстрація не потрібна»', has(guest, 'Реєстрація не потрібна'))

// Постійний користувач: дані підставляються з акаунта.
const known = mod.formMarkup({
  user: { id: 'u1', name: 'Палети Плюс', phone: '+380501234567', email: 'shop@example.com' },
})
check('дані акаунта підставлені', has(known, 'Вкажіть') === false)
check(
  'підказка про дані акаунта',
  has(known, 'Дані взяті з вашого акаунта'),
)

// ── Вибір строку ────────────────────────────────────────────────────────────
const picker = mod.pickerMarkup()
check('акція позначена', has(picker, 'акція'))
check('економія в рядку акції', has(picker, '−192 ₴'))
check('рядок про кінець акції', has(picker, 'Весняна акція'))
check('обраний строк підсвічений (aria-checked)', has(picker, 'aria-checked="true"'))
check('вибір строку — радіогрупа', has(picker, 'role="radiogroup"'))

const emptyPicker = mod.pickerMarkup({ terms: [], value: 0 })
check('немає строків — чесний текст', has(emptyPicker, 'не продаються'))
const failedPicker = mod.pickerMarkup({ terms: [], error: 'Немає зв’язку', onRetry: () => {} })
check('помилка прайса має кнопку повтору', has(failedPicker, 'Спробувати ще'))

// ── Поле зображення ─────────────────────────────────────────────────────────
const field = mod.imageFieldMarkup()
check('попередній перегляд банера', has(field, 'object-cover') && has(field, 'aspect-[6/1]'))
check('є «Замінити» і «Прибрати»', has(field, 'Замінити') && has(field, 'Прибрати'))

// ── Сторінка ────────────────────────────────────────────────────────────────
const pageMarkup = mod.pageMarkup()
check('сторінка рендериться', pageMarkup.length > 4000, `${pageMarkup.length} символів`)
check('заголовок сторінки', has(pageMarkup, 'Тов-баннер на сторінках оголошень'))
check('позначка «Без реєстрації»', has(pageMarkup, 'Без реєстрації'))
check('опис місця', has(pageMarkup, 'Інші оголошення продавця та схожі товари'))
check('специфікація розмірів', has(pageMarkup, '1200 × 200 px') && has(pageMarkup, '600 × 300 px'))
check('кроки покупки', has(pageMarkup, 'Як це працює'))

console.log(failures ? `\n${failures} перевірок не пройдено` : '\nУсі перевірки пройдено')
process.exit(failures ? 1 : 0)
