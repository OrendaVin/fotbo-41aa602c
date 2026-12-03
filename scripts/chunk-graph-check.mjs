// Перевірка шарів збірки — щоб біла сторінка не повернулася.
//
//   node scripts/chunk-graph-check.mjs
//
// Читає ВЖЕ ЗІБРАНІ файли з dist/assets (сам нічого не збирає) і перевіряє ту
// саму вимогу, що записана в vite.config.js: стрілки між шарами дивляться лише
// вниз.
//
//   vendor ← core ← admin ← app (index-*.js)
//
// Якщо шар імпортує шар, який імпортує його, браузер змушений почати виконувати
// один із них першим — і той, що стартує другим, бачить namespace-обʼєкти
// (React) ще порожніми. Перший же виклик падає з
//
//   Uncaught TypeError: Cannot read properties of undefined
//                      (reading 'createContext')
//
// до того, як React устигне змонтувати перший компонент: #root лишається
// порожнім. Саме це й сталося, коли CommonJS-обгортка React
// (`\0…/node_modules/react/index.js?commonjs-es-import`) потрапила в `core`,
// поки react-router у `vendor` тягнув її звідти.
//
// Скрипт зупиняється з кодом 1 на будь-якій стрілці вгору або на циклі.

import { existsSync, readFileSync, readdirSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const ASSETS = 'dist/assets'

/** The layer of a chunk file, from the name Vite gave it. */
const layerOf = (file) => {
  if (file.startsWith('vendor-')) return 'vendor'
  if (file.startsWith('core-')) return 'core'
  if (file.startsWith('admin-')) return 'admin'
  return 'app'
}

const RANK = { vendor: 0, core: 1, admin: 2, app: 3 }

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
}

if (!existsSync(ASSETS)) {
  console.log(`✗ немає ${ASSETS} — спершу зберіть проєкт`)
  process.exit(1)
}

const files = readdirSync(ASSETS).filter((file) => file.endsWith('.js'))
console.log(`\nШари збірки (${files.length} файлів):`)

// chunk -> chunks it imports
const graph = new Map()
for (const file of files) {
  const code = readFileSync(resolve(ASSETS, file), 'utf8')
  const imports = new Set()
  for (const match of code.matchAll(/from"\.\/([^"]+\.js)"/g)) {
    if (match[1] !== file) imports.add(match[1])
  }
  graph.set(file, imports)
  console.log(`  · ${file} (${layerOf(file)}) → ${[...imports].join(', ') || '—'}`)
}

console.log('\nСтрілки між шарами:')
let upward = 0
for (const [file, imports] of graph) {
  const from = layerOf(file)
  for (const target of imports) {
    const to = layerOf(target)
    if (RANK[to] > RANK[from]) {
      upward += 1
      console.log(`  ✗ ${from} → ${to}   (${file} імпортує ${target})`)
    }
  }
}
check('жоден шар не імпортує шар вище за себе', upward === 0, `${upward} стрілок угору`)

console.log('\nЦикли:')
const cycles = []
const state = new Map()
const walk = (file, trail) => {
  if (state.get(file) === 'open') {
    cycles.push([...trail, file].join(' → '))
    return
  }
  if (state.get(file) === 'done') return
  state.set(file, 'open')
  for (const next of graph.get(file) || []) walk(next, [...trail, file])
  state.set(file, 'done')
}
for (const file of graph.keys()) walk(file, [])
for (const cycle of cycles) console.log(`  ✗ ${cycle}`)
check('у збірці немає циклів між чанками', cycles.length === 0, `${cycles.length} циклів`)

console.log('\nReact у нижньому шарі:')
const vendor = files.filter((file) => layerOf(file) === 'vendor')
const vendorCode = vendor.map((file) => readFileSync(resolve(ASSETS, file), 'utf8')).join('\n')
check('шар vendor існує', vendor.length > 0)
check(
  'React лежить у vendor (createContext там, а не в core)',
  vendorCode.includes('createContext'),
)
const consumers = [...graph].filter(([, imports]) => vendor.some((file) => imports.has(file)))
const others = files.filter((file) => layerOf(file) !== 'vendor')
check(
  'усі шари беруть React із vendor',
  consumers.length === others.length,
  others.filter((file) => !consumers.some(([f]) => f === file)).join(', '),
)
check(
  'жоден файл не імпортує вхідний чанк (index-*.js)',
  [...graph.values()].every((imports) => ![...imports].some((file) => layerOf(file) === 'app')),
)

console.log(failures === 0 ? '\n✓ шари збірки в порядку\n' : `\n✗ помилок: ${failures}\n`)
process.exit(failures === 0 ? 0 : 1)
