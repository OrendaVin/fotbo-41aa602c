// Перевірка рендером: «Додати оголошення» — один суцільний аркуш.
// node tmp/listing-form-render.mjs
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
import SellerProductForm from './src/features/seller/SellerProductForm.jsx'

const wrap = (node) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: ['/seller/products/new'] },
      React.createElement(Providers, null, node)),
  )

export const markup = {
  create: () => wrap(React.createElement(SellerProductForm, { onSaved() {}, onCancel() {} })),
  edit: () =>
    wrap(React.createElement(SellerProductForm, {
      product: {
        id: 'p1', collection: 'electronics', name: 'iPhone 15 Pro', price: 42000,
        description: 'Стан ідеальний, повний комплект, гарантія магазину.', city: 'Київ',
        images: ['/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg'], quantity: 1,
        delivery: 'Нова пошта', condition: 'new',
      },
      onSaved() {}, onCancel() {},
    })),
}
`

const workDir = mkdtempSync(join(tmpdir(), 'listing-form-'))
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

const BLOCKS = ['category', 'content', 'media', 'price', 'location', 'contacts', 'publish']

for (const [name, build1] of Object.entries(mod.markup)) {
  console.log(`\n[${name}]`)
  const html = build1()
  check('рендериться', html.length > 2000, `${html.length} символів`)

  for (const id of BLOCKS) {
    check(`блок ${id} на місці`, html.includes(`id="listing-block-${id}"`))
  }

  check('одна форма', (html.match(/<form/g) || []).length === 1)
  check('жодної h1 (назву тримає сторінка)', !html.includes('<h1'))
  check('немає карток-панелей на кожне поле', !html.includes('rounded-2xl'), '')
  check('немає сторонніх тіней', !/shadow-(md|lg|xl|2xl)\b/.test(html))
  check('колонка обмежена (max-w-narrow)', html.includes('max-w-narrow'))
  check('голова: рубрика + назва', html.includes('font-serif'))
  const labels = name === 'edit'
    ? ['Зберегти зміни', 'Перевірити', 'Скасувати', 'Закрити']
    : ['Опублікувати', 'Перевірити', 'Очистити', 'Закрити']
  check('кнопки на місці', labels.every((label) => html.includes(label)))
  check('стара колонка попереднього перегляду зникла', !html.includes('Попередній перегляд'))
  check('лічильник фото на місці', html.includes('фото') || html.includes('Головне'))
  check('поле опису — textarea', html.includes('<textarea'))
  check('немає фіксованих ширин', !/w-\[(\d+)px\]/.test(html))

  if (name === 'edit') {
    check('режим редагування: кнопка «Зберегти зміни»', html.includes('Зберегти зміни'))
    check('режим редагування: фото підставлені', html.includes('/uploads/photo_2026-10-12'))
  }
}

console.log(`\n${failures === 0 ? 'Усе гаразд' : `Провалено: ${failures}`}`)
process.exit(failures === 0 ? 0 : 1)
