// Перевірка звʼязку покупця з продавцем на сторінці оголошення.
// node tmp/contact-wire-check.mjs
//
// 1) усі змінені модулі збираються (синтаксис + розвʼязання імпортів);
// 2) блок «Звʼязок із продавцем» рендериться у трьох станах: номер дозволено,
//    номер приховано, номера немає — у всіх трьох мусить бути чат;
// 3) картка каталогу веде в чат (кнопка, не посилання на сторінку).
import { mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve, dirname } from 'path'
import { pathToFileURL, fileURLToPath } from 'url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import BuyerActions from './src/features/product/BuyerActions.jsx'
import SellerBlock from './src/features/product/SellerBlock.jsx'
import ItemCard from './src/features/catalog/ItemCard.jsx'

const wrap = (node) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/electronics/test'] },
      React.createElement(Providers, null, node)),
  )

const shop = (extra = {}) => ({
  id: 'shop-1', name: 'ТехноСвіт', slug: 'tekhnosvit', status: 'approved',
  city: 'Київ', phone: '+380 67 214 55 08', rating: 4.8, reviewsCount: 12,
  ...extra,
})

const listing = { id: 'listing-9', name: 'Смартфон Samsung Galaxy S23' }

const item = (extra = {}) => ({
  id: 'listing-9', name: 'Смартфон Samsung Galaxy S23', slug: 'samsung-s23',
  price: 21999, inStock: true, images: ['/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg'],
  sellerId: 'shop-1', city: 'Київ', collection: 'electronics',
  ...extra,
})

export const markup = {
  phoneAllowed: () => wrap(React.createElement(BuyerActions, { seller: shop(), listing })),
  phoneHidden: () => wrap(React.createElement(BuyerActions, { seller: shop({ showPhone: false }), listing })),
  phoneMissing: () => wrap(React.createElement(BuyerActions, { seller: shop({ phone: '' }), listing })),
  listingHiddenPhone: () =>
    wrap(React.createElement(BuyerActions, {
      seller: shop(), listing: { ...listing, attr_contactPhone: '+380 44 111 22 33', attr_showPhone: 'false' },
    })),
  sellerBlock: () => wrap(React.createElement(SellerBlock, { seller: shop(), productId: 'listing-9' })),
  cardMarket: () => wrap(React.createElement(ItemCard, { item: item(), basePath: '/electronics' })),
  cardPlain: () => wrap(React.createElement(ItemCard, { item: item({ sellerId: undefined }), basePath: '/electronics' })),
}
`

const workDir = mkdtempSync(join(tmpdir(), 'contact-wire-'))
const bundlePath = join(workDir, 'harness.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'harness.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  outfile: bundlePath,
  jsx: 'automatic',
  logLevel: 'error',
})

globalThis.window = globalThis.window || {
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
}
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}

const mod = await import(pathToFileURL(bundlePath).href)

let failures = 0
const check = (name, ok, extra = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
}

const html = Object.fromEntries(
  Object.entries(mod.markup).map(([key, render]) => {
    try {
      return [key, render()]
    } catch (err) {
      return [key, `__ERROR__ ${err.message}`]
    }
  })
)

console.log('\n[блок «Звʼязок із продавцем» — номер дозволено]')
check('рендериться', html.phoneAllowed.length > 300, html.phoneAllowed.slice(0, 120))
check('є «Написати продавцю»', html.phoneAllowed.includes('Написати продавцю'))
check('є «Показати телефон»', html.phoneAllowed.includes('Показати телефон'))
check('номер не надрукований до натискання', !html.phoneAllowed.includes('214 55 08'))
check('немає tel: до натискання', !html.phoneAllowed.includes('tel:'))
check('назва магазину веде на його сторінку', html.phoneAllowed.includes('/seller/tekhnosvit'))

console.log('\n[номер приховано продавцем]')
check('рендериться', html.phoneHidden.length > 200)
check('чат лишився', html.phoneHidden.includes('Написати продавцю'))
check('кнопки телефону немає', !html.phoneHidden.includes('Показати телефон'))
check('номер не надрукований', !html.phoneHidden.includes('214 55 08'))
check('пояснення про чат є', html.phoneHidden.includes('не показав номер'))

console.log('\n[номера немає зовсім]')
check('чат лишився', html.phoneMissing.includes('Написати продавцю'))
check('кнопки телефону немає', !html.phoneMissing.includes('Показати телефон'))

console.log('\n[номер приховано для одного оголошення (attr_showPhone)]')
check('чат лишився', html.listingHiddenPhone.includes('Написати продавцю'))
check('номера оголошення немає', !html.listingHiddenPhone.includes('111 22 33'))
check('немає tel: до натискання', !html.listingHiddenPhone.includes('tel:'))

console.log('\n[блок продавця]')
check('рендериться', html.sellerBlock.length > 300, html.sellerBlock.slice(0, 120))
check('кнопка чату — зі спільного компонента', html.sellerBlock.includes('Написати продавцю'))
check('номер у блоці не друкується', !html.sellerBlock.includes('214 55 08'))

console.log('\n[картка каталогу]')
check('оголошення магазину: «Звʼязатися з продавцем» — кнопка', /<button[^>]*>(?:(?!<\/button>).)*Звʼязатися з продавцем/s.test(html.cardMarket))
check(
  'оголошення магазину: немає посилання-кнопки на сторінку',
  !/href="\/electronics\/samsung-s23"[^>]*>(?:(?!<\/a>).)*Звʼязатися з продавцем/s.test(html.cardMarket)
)
check('оголошення сайту: «Купити» на місці', html.cardPlain.includes('Купити'))

console.log(`\n${failures === 0 ? 'Усе гаразд' : `Провалено перевірок: ${failures}`}\n`)
process.exit(failures === 0 ? 0 : 1)
