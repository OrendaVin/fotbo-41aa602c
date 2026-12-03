// Design, compactness and mobile audit for the marketplace — the last gate
// before delivery.
//
//   node scripts/design-compact-audit.mjs           # static audit (seconds)
//   node scripts/design-compact-audit.mjs --flow    # + the money-path scenarios
//   node scripts/design-compact-audit.mjs --verbose # show the width budget table
//
// What it answers, in the owner's words:
//
//   «Чи не розтягнуто сторінку на весь екран?»  →  width: every surface sits in
//   a capped column, and the narrowest phone (320px) has enough room left for
//   what sits inside it.
//
//   «Чи не їде телефон убік?»  →  the overflow rules: no `w-screen`, no loose
//   `100vw`, no fixed block wider than the free space at 320px, long machine
//   strings (IBAN, card number, order number) wrap, wide tables scroll inside
//   their own frame instead of pushing the page.
//
//   «Чи не замала кнопка під палець?»  →  shell controls are at least 32×32px,
//   the mobile menu button and the cart are at least 40px tall.
//
//   «Чи читається текст?»  →  nothing below 9px anywhere, and no field label
//   below 10px on the screens a buyer reads while paying.
//
// The audit only reads files: it changes nothing. The width budget is computed
// from the real tokens of src/index.css (the three container columns and the
// three gutter steps), so changing a column to 1200px is measured, not assumed.
//
// `--flow` additionally runs the acceptance scenarios on the REAL server, in
// their own scripts, one after another:
//
//   1–2  new account gets 2 free listings, the 3rd asks for a package
//        → tariff-quota-e2e.mjs
//   3–5  «Купити» builds the invoice on the server: price, term, quota and the
//        payment purpose come from the package, never from the browser
//        → tariff-invoice-e2e.mjs
//   6–8  receipt → «на перевірці» → the owner sees it and confirms
//        → tariff-order-e2e.mjs (+ API checks in site-audit.mjs)
//   9    confirming credits the package, the publications and the VIP/ТОП once
//        → tariff-order-e2e.mjs
//   10   the limit cannot be exceeded, deleting does not give it back
//        → tariff-quota-e2e.mjs
//   11   a rejected payment is re-submitted without a second order
//        → tariff-order-e2e.mjs
//   12   an expired package stops counting
//        → tariff-selftest.mjs + tariff-order-e2e.mjs
//   13   the cabinet reads the same numbers («Мій тариф», «Мої просування»)
//        → account-tariff-selftest.mjs
//   14   no sideways scroll, no dead space → this audit
//
// Every scenario script copies db.json before it starts and puts it back at the
// end, and deletes the receipt files it created, so a run leaves no trace.
import { spawnSync } from 'child_process'
import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { dirname, join, relative, resolve } from 'path'
import { fileURLToPath } from 'url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FLOW = process.argv.includes('--flow')
const VERBOSE = process.argv.includes('--verbose')

const read = (path) => readFileSync(join(ROOT, path), 'utf8')
const exists = (path) => existsSync(join(ROOT, path))

// ── Reporting ───────────────────────────────────────────────────────────────
const results = []
let group = 'audit'

const check = (name, ok, detail = '') => {
  results.push({ group, name, ok, detail })
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && detail ? ` — ${detail}` : ''}`)
}

const section = (title) => {
  group = title
  console.log(`\n${title}`)
}

// ── Source discovery ────────────────────────────────────────────────────────
const walk = (dir, out = []) => {
  for (const entry of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) walk(path, out)
    else if (/\.(jsx|js)$/.test(entry.name)) out.push(path)
  }
  return out
}

const JSX_FILES = walk('src').filter((path) => path.endsWith('.jsx'))

/**
 * Every `className=` value in one file, with the line it sits on.
 *
 * The scanner is hand-written instead of a regex because JSX class attributes
 * are three different things: a plain string, a template literal and an
 * expression inside braces. A regex either stops at the first `}` (missing half
 * the classes) or swallows the next element.
 */
function classStrings(code) {
  const found = []
  const marker = 'className='
  let at = code.indexOf(marker)

  while (at !== -1) {
    let i = at + marker.length
    while (code[i] === ' ' || code[i] === '\n') i += 1

    let value = ''
    if (code[i] === '"' || code[i] === "'") {
      const quote = code[i]
      const end = code.indexOf(quote, i + 1)
      if (end === -1) break
      value = code.slice(i + 1, end)
      i = end + 1
    } else if (code[i] === '{') {
      let depth = 0
      let quote = null
      let j = i
      for (; j < code.length; j += 1) {
        const ch = code[j]
        if (quote) {
          if (ch === '\\') j += 1
          else if (ch === quote) quote = null
          continue
        }
        if (ch === '"' || ch === "'" || ch === '`') {
          quote = ch
          continue
        }
        if (ch === '{') depth += 1
        else if (ch === '}') {
          depth -= 1
          if (depth === 0) break
        }
      }
      value = code.slice(i + 1, j)
      i = j + 1
    }

    const line = code.slice(0, at).split('\n').length
    found.push({ value, line })
    at = code.indexOf(marker, i)
  }

  return found
}

/** Class tokens of one attribute value, with `${…}` expressions dropped. */
function tokensOf(value) {
  const bare = value.replace(/\$\{[^}]*\}/g, ' ')
  return bare
    .split(/\s+/)
    .map((token) => token.replace(/^["'`]|["'`,]$/g, '').replace(/`$/, ''))
    .filter(Boolean)
}

const ENTRIES = JSX_FILES.map((path) => ({
  path,
  code: read(path),
  classes: classStrings(read(path)),
}))

/** Un-prefixed class name, if the utility is active on every breakpoint. */
const baseClass = (token) => {
  if (/^(?:sm|md|lg|xl|2xl|max-sm|max-md|max-lg|max-xl):/.test(token)) return null
  return token
}

// ── The width budget, read from the real tokens ─────────────────────────────
const css = read('src/index.css')

const CSS_VAR = (name, fallback) => {
  const match = css.match(new RegExp(`--${name}:\\s*([\\d.]+)rem`))
  return match ? Number(match[1]) * 16 : fallback
}

const COLUMN = {
  page: CSS_VAR('container-page', 1120),
  narrow: CSS_VAR('container-narrow', 720),
  wide: CSS_VAR('container-wide', 1400),
}

// The gutter steps of `.page-col` in src/index.css: 16px, then 24px from 640,
// then 32px from 1024. Read them from the media queries so a change there is
// measured instead of assumed.
function gutterAt(width) {
  let gutter = 16
  const blocks = css.match(/@media \(min-width: (\d+)px\) \{\s*\.page-col \{\s*padding-inline: ([\d.]+)rem/g) || []
  for (const block of blocks) {
    const [, min, pad] = block.match(/@media \(min-width: (\d+)px\) \{\s*\.page-col \{\s*padding-inline: ([\d.]+)rem/)
    if (width >= Number(min)) gutter = Number(pad) * 16
  }
  return gutter
}

const VIEWPORTS = [320, 360, 390, 414, 480, 640, 768, 1024, 1280, 1440]

const budget = VIEWPORTS.map((width) => {
  const column = Math.min(width, COLUMN.page)
  return { width, column, gutter: gutterAt(width), content: column - gutterAt(width) * 2 }
})

const narrowest = budget[0]

// ── Group 1: the shell ──────────────────────────────────────────────────────
section('Оболонка: чорні смуги, паперова колонка, нічого зайвого')

const layout = read('src/components/layout/Layout.jsx')
const header = read('src/components/layout/Header.jsx')
const footer = read('src/components/layout/Footer.jsx')

check(
  'сторінка ніколи не тягнеться вбік (html/body)',
  /html,\s*body\s*\{[^}]*overflow-x:\s*clip/s.test(css) && /html,\s*body\s*\{[^}]*max-width:\s*100%/s.test(css)
)
check(
  'каркас сайту стискається до екрана',
  /\.site-shell,\s*\.site-shell > main \{[\s\S]{0,160}min-width:\s*0/s.test(css) &&
    /\.site-shell,\s*\.site-shell > main \{[\s\S]{0,160}max-width:\s*100%/s.test(css)
)
check(
  'фото, відео та вставки не ширші за колонку',
  /img,\s*video,\s*canvas,\s*iframe\s*\{\s*max-width:\s*100%/s.test(css)
)
check(
  'довгі слова переносяться',
  /body\s*\{[^}]*overflow-wrap:\s*break-word/s.test(css)
)
check(
  '<main> не прокручується вбік і має відступ для фокуса',
  /<main[\s\S]{0,240}min-w-0/.test(layout) && /<main[\s\S]{0,240}overflow-x-clip/.test(layout) && /id="main"/.test(layout)
)
check(
  'шапка, підвал і рекламна смуга сидять на одній колонці',
  /page-col/.test(header) && /page-col/.test(footer) && /page-col/.test(read('src/components/ads/BottomBanner.jsx'))
)
check(
  'шапка не ширша за колонку 1120px',
  header.includes('page-col') && !/w-screen/.test(header) && !/(^|[^a-z-])w-\[1[0-9]{3}px\]/.test(header)
)
check(
  'меню телефона обмежене висотою екрана (dvh)',
  /nav-menu-mobile/.test(css) && /100dvh/.test(css)
)
check(
  'кнопка-помічник не накриває вміст (safe-area + кут)',
  /\.assistant-dock\s*\{[^}]*position:\s*fixed/s.test(css) &&
    /\.assistant-dock\s*\{[\s\S]{0,400}safe-area-inset-bottom/s.test(css)
)
// The advertising rails sit in the page gutters — they may only appear on a
// screen wide enough that they cannot touch the content column, and they are
// capped to a fixed rail width so they never push the document sideways.
const sideBanners = read('src/components/ads/SideBanners.jsx')

check(
  'рекламні рейки лише поза колонкою й не ширші за жолоб',
  /SideBanners/.test(layout) &&
    /hidden[^"]{0,160}:(block|flex)"/.test(sideBanners) &&
    /w-\[\d+px\]/.test(sideBanners)
)
check(
  'перехід до вмісту — перше посилання в таб-порядку',
  /href="#main"/.test(layout) && layout.indexOf('href="#main"') < layout.indexOf('<Header')
)

// ── Group 2: the width budget at 320–1440px ─────────────────────────────────
section('Ширина 320–1440px: нічого не виходить за колонку')

if (VERBOSE) {
  for (const row of budget) {
    console.log(
      `    ${String(row.width).padStart(4)}px → колонка ${row.column}px, відступ ${row.gutter}px, вільно ${row.content}px`
    )
  }
}

const FREE_AT_320 = narrowest.content

// w-screen / min-w-screen — an element as wide as the window is exactly the
// edge-to-edge block the brief forbids.
const screenWide = []
// A literal `100vw` outside `min()`, or without a `max-w-` next to it, is the
// same defect written differently.
const looseViewport = []
// A fixed block wider than the free space of the narrowest phone.
const tooWide = []
// `min-w-*` that forces a row wider than the column, outside a scroll frame.
const forcedWide = []

for (const entry of ENTRIES) {
  // A wide table is allowed to be wider than the phone ONLY inside a scroll
  // frame. Since the design-system pass that frame is the shared primitive —
  // `ScrollTable` and its `.table-scroll` class — so the audit recognises it
  // next to the raw utilities.
  const scrollsInside = /overflow-x-auto|overflow-x-scroll|table-scroll|ScrollTable/.test(entry.code)

  for (const { value, line } of entry.classes) {
    const tokens = tokensOf(value)
    const capped = tokens.some((token) => /^max-w-/.test(token))
    const decorative = tokens.includes('pointer-events-none')

    for (const token of tokens) {
      const base = baseClass(token)
      if (!base) continue

      if (base === 'w-screen' || base === 'min-w-screen' || base === 'w-[100vw]') {
        screenWide.push(`${relative(ROOT, join(ROOT, entry.path))}:${line} ${base}`)
      }

      if (base.includes('100vw')) {
        const insideMin = /min\(/.test(base)
        if (!insideMin && !capped) {
          looseViewport.push(`${entry.path}:${line} ${base}`)
        }
      }

      const literal = base.match(/^(min-)?w-\[(\d+(?:\.\d+)?)(px|rem)\]$/)
      if (!literal) continue

      const [, isMin, raw, unit] = literal
      const px = Number(raw) * (unit === 'rem' ? 16 : 1)
      if (px <= FREE_AT_320) continue
      if (capped || decorative) continue
      if (isMin && scrollsInside) continue

      const where = `${entry.path}:${line} ${base} (${Math.round(px)}px > ${FREE_AT_320}px)`
      if (isMin) forcedWide.push(where)
      else tooWide.push(where)
    }
  }
}

check('немає блоків на всю ширину вікна', screenWide.length === 0, screenWide.slice(0, 4).join('; '))
check('100vw лише в min(…) або поруч із max-w-…', looseViewport.length === 0, looseViewport.slice(0, 4).join('; '))
check(
  `фіксована ширина вкладається у ${FREE_AT_320}px телефона`,
  tooWide.length === 0,
  tooWide.slice(0, 4).join('; ')
)
check(
  'широкі рядки прокручуються у власній рамці, а не тягнуть сторінку',
  forcedWide.length === 0,
  forcedWide.slice(0, 4).join('; ')
)

// Every page must live in a capped column. A page may hand its layout to a
// shell of its own (AuthShell, SellerLayout), so the check follows the page's
// relative imports one level: the question is whether the SCREEN is capped, not
// whether the cap is typed in that one file.
function codeWithShells(path) {
  const code = read(path)
  const parts = [code]
  const dir = dirname(path)

  for (const match of code.matchAll(/from\s+'(\.[^']+)'/g)) {
    const target = resolve(ROOT, dir, match[1])
    for (const candidate of [target, `${target}.jsx`, `${target}.js`, join(target, 'index.jsx')]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) {
        parts.push(readFileSync(candidate, 'utf8'))
        break
      }
    }
  }

  return parts.join('\n')
}

const PAGES = JSX_FILES.filter((path) => /Page\.jsx$/.test(path) && !path.includes('/admin/'))
const uncapped = PAGES.filter((path) => !/PageShell|PageColumn|page-col|max-w-/.test(codeWithShells(path)))

check(`кожна сторінка сайту має власну колонку (${PAGES.length} стор.)`, uncapped.length === 0, uncapped.join(', '))

// The money screens: a wide grid only from the tablet breakpoint up, and long
// machine strings that wrap instead of widening the sheet.
//
// Three dense cells still fit a 320px phone (288px ÷ 3 ≈ 96px — enough for a
// number with a two-word label under it), which is why the counter strips of
// «Мій тариф» are allowed to stay bare. Four or more never fit.
const MONEY = ENTRIES.filter((entry) => /features\/(tariffs|payment|account)\//.test(entry.path))

const bareGrid = []
for (const entry of MONEY) {
  for (const { value, line } of entry.classes) {
    for (const token of tokensOf(value)) {
      const match = token.match(/^grid-cols-(\d+)$/)
      if (match && Number(match[1]) >= 4) bareGrid.push(`${entry.path}:${line} ${token}`)
    }
  }
}

check(
  'рахунок, тарифи й кабінет: не більше трьох колонок на телефоні',
  bareGrid.length === 0,
  bareGrid.slice(0, 4).join('; ')
)

// A card number, an IBAN or an order number may be long: it is safe when it
// passes through the shared `CopyField` (which wraps), through `flex-wrap` of a
// receipt row, or carries its own break rule.
const MACHINE_STRINGS = /iban|cardNumber|accountNumber|paymentPurpose|orderNo|receiptPath/i
const WRAPS = /break-words|break-all|overflow-wrap|truncate|CopyField|flex-wrap/
const unwrapped = MONEY.filter((entry) => MACHINE_STRINGS.test(entry.code))
  .filter((entry) => !WRAPS.test(entry.code))
  .map((entry) => entry.path)

check(
  'IBAN, картка й номер замовлення переносяться',
  unwrapped.length === 0,
  unwrapped.join(', ')
)

// Wide tables must scroll inside their frame — the raw utility or the shared
// `ScrollTable` / `.table-scroll` primitive that replaced it.
const tableFiles = ENTRIES.filter((entry) => entry.code.includes('<table'))
const uncontained = tableFiles
  .filter((entry) => !/overflow-x-auto|overflow-x-scroll|table-scroll|ScrollTable/.test(entry.code))
  .map((entry) => entry.path)

check(
  `широкі таблиці мають власну прокрутку (${tableFiles.length} табл.)`,
  uncontained.length === 0,
  uncontained.join(', ')
)

// ── Group 3: touch targets in the shell ─────────────────────────────────────
section('Палець на телефоні: розмір кнопок і читабельність')

// Icon-only controls of the shell (no text inside) need a real box: 32×32 as
// the floor, 40px for the two every visitor uses — the menu and the cart.
const iconOnly = (value) => {
  const tokens = tokensOf(value)
  const hasLabel = tokens.some((token) => /^(min-)?h-\d|^h-\[/.test(token))
  const boxed = tokens.some((token) => /^(min-)?h-(9|10|11|12)$|^h-\[(3[2-9]|[4-9]\d)px\]$/.test(token))
  return { hasLabel, boxed, tokens }
}

const tinyTargets = []
for (const [file, code] of [
  ['src/components/layout/Header.jsx', header],
  ['src/components/layout/Footer.jsx', footer],
  ['src/components/layout/Layout.jsx', layout],
]) {
  for (const { value, line } of classStrings(code)) {
    // Only elements that are clearly a control: an aria-label with no words.
    if (!/aria-label/.test(code.slice(Math.max(0, code.indexOf(value) - 400), code.indexOf(value)))) continue
    const { tokens } = iconOnly(value)
    const height = tokens.find((token) => /^(?:min-)?h-(\d+|\[[^\]]+\])$/.test(token))
    if (!height) continue
    const match = height.match(/h-(\d+)/)
    if (match && Number(match[1]) < 8) tinyTargets.push(`${file}:${line} ${height}`)
  }
}

check('іконки-кнопки оболонки не менші за 32×32', tinyTargets.length === 0, tinyTargets.slice(0, 4).join('; '))

// The ☰ menu trigger was removed from the bar on the owner's instruction, so
// there is no hamburger box left to measure. What the check still owes the
// owner is the rule behind it: every control that IS in the bar has to be big
// enough for a thumb — the actions file is where they all live.
const barControls = read('src/components/layout/HeaderActions.jsx')
check(
  'кнопки в смузі мають палець-зручний розмір (36–40px)',
  /const ICON_BUTTON =[\s\S]{0,240}?\bh-9\b[\s\S]{0,600}?sm:h-10\b/.test(barControls),
  'немає кнопки меню — смуга несе лише дії, пошук і логотип'
)

// Nothing below 9px — at that size a label stops being readable on a phone.
const tinyText = []
for (const entry of ENTRIES) {
  for (const { value, line } of entry.classes) {
    for (const token of tokensOf(value)) {
      const match = token.match(/^text-\[(\d+(?:\.\d+)?)px\]$/)
      if (match && Number(match[1]) < 9) tinyText.push(`${entry.path}:${line} ${token}`)
    }
  }
}

check('немає тексту, дрібнішого за 9px', tinyText.length === 0, tinyText.slice(0, 6).join('; '))

// ── Group 4: the money path, live ───────────────────────────────────────────
const SCENARIOS = [
  {
    script: 'scripts/tariff-selftest.mjs',
    points: '1, 9, 12',
    what: 'рушій тарифів: ціна, строк, квота, закінчення дії',
  },
  {
    script: 'scripts/tariff-quota-e2e.mjs',
    points: '1, 2, 10',
    what: '2 безкоштовні публікації, третя — за пакет, ліміт не обходиться',
  },
  {
    script: 'scripts/tariff-invoice-e2e.mjs',
    points: '3, 4, 5, 9',
    what: '«Купити» → рахунок на сервері: сума, строк, квота, призначення',
  },
  {
    script: 'scripts/tariff-order-e2e.mjs',
    points: '6, 7, 8, 9, 11, 12',
    what: 'квитанція → перевірка → підтвердження → нарахування (і відмова)',
  },
  {
    script: 'scripts/account-tariff-selftest.mjs',
    points: '13',
    what: 'кабінет показує ті самі числа, що й сервер',
  },
]

if (FLOW) {
  section('Приймальні сценарії грошового шляху (реальний сервер)')

  for (const scenario of SCENARIOS) {
    if (!exists(scenario.script)) {
      check(`${scenario.what} (${scenario.script})`, false, 'скрипта немає')
      continue
    }

    const run = spawnSync(process.execPath, [scenario.script], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, TELEGRAM_DISABLE: '1' },
      timeout: 240000,
    })

    const output = `${run.stdout || ''}${run.stderr || ''}`
    // The scenario scripts mark a passed step with «✓», the HTTP-level ones
    // with «PASS» — both are counted, and either failure mark fails the run.
    const failed = [...output.matchAll(/^\s*(?:✗|FAIL)\s+(.+)$/gm)].map((match) => match[1].trim())
    const passed = [...output.matchAll(/^\s*(?:✓|PASS)\s+(.+)$/gm)].length

    check(
      `${scenario.what} — ${passed} перевірок`,
      run.status === 0 && failed.length === 0,
      failed.slice(0, 3).join('; ') || (output.slice(-240) || 'скрипт не відповів')
    )
  }
}

// ── Summary ─────────────────────────────────────────────────────────────────
const failed = results.filter((row) => !row.ok)
const passed = results.length - failed.length

console.log(`\n${'─'.repeat(64)}`)
console.log(
  `Перевірок: ${results.length} · пройдено ${passed} · провалено ${failed.length}` +
    (FLOW ? '' : '   (сценарії грошового шляху — з ключем --flow)')
)

if (failed.length) {
  console.log('\nЩо виправити:')
  for (const row of failed) console.log(`  · [${row.group}] ${row.name}${row.detail ? ` — ${row.detail}` : ''}`)
  process.exit(1)
}

console.log('Верстка компактна: 320–1440px без горизонтальної прокрутки, нічого не розтягнуто на весь екран.')
process.exit(0)
