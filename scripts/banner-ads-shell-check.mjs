// «Банерна реклама» — приймальна перевірка КРОКУ 3: токени, оболонка розділу
// з п’ятьма вкладками й одні двері в меню.
//
//   node scripts/banner-ads-shell-check.mjs
//
// Попередні скрипти довели, що розділ існує й дані цілі
// (banner-ads-section-check.mjs). Цей перевіряє ІНШЕ — те, чим цей крок
// закінчується, і нічого не змінює: ні db.json, ні мережу, ні файли сайту.
//
//   1. ТОКЕНИ. Оболонка не пише жодного hex-значення: колір, волосяна лінія,
//      золото й «папір» темного гросбуха — токени `src/index.css`. Два з них
//      додані саме цим кроком і мусять існувати: `--color-parchment` (тепле
//      чорнило темних таблиць) і `--font-mono` (табличні цифри), а шрифт
//      IBM Plex Mono — підключений у `index.html`, інакше токен бреше.
//   2. КОНТРАСТ. `--color-parchment` на `--color-dark` мусить давати ≥ 7:1,
//      а `pewter` на `graphite` ≥ 4.5:1 — інакше це не «тепла сторінка
//      гросбуха», а нечитабельний текст.
//   3. ОБОЛОНКА — ТЕМНА. Шапка й рейка вкладок належать тому самому
//      інструменту, що й таблиця під ними: `bg-dark` / `bg-graphite` і
//      волосяна `border-line-dark`, а не біла картка `bg-surface` поверх
//      темного екрана.
//   4. П’ЯТЬ ВКЛАДОК, ОДНА ВІДКРИТА. Рейка малює рівно п’ять вкладок у
//      порядку карти (`BANNER_ADS_TABS`), кожна зі своїм номером гросбуха
//      (01…05), `aria-current="page"` — лише в однієї, і лише в неї золоте
//      підкреслення.
//   5. ОДНА ШАПКА. Рівно один `h1` на кожній вкладці, три рядки тексту й
//      номер відкритої вкладки табличними цифрами — без постера.
//   6. ТЕЛЕФОН. Рейка гортається у власному вікні (`.table-scroll`), у файлі
//      немає фіксованих ширин, ширших за 380px, і немає `overflow-x`.
//   7. ОДНІ ДВЕРІ. У бічній панелі немає жодного рядка банерної реклами:
//      кожна колекція, чий підпис каже «банер» чи «реклама», або належить
//      розділу (`BANNER_ADS_REPLACES`), або не потрапляє в меню взагалі.
//      «Просування» (VIP/ТОП) при цьому лишається на місці — це окрема
//      система, і крок її не чіпає.
//
// Мережа не потрібна: запит до API підмінено. db.json лише читається.

import { build } from 'esbuild'
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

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

const read = (path) => readFileSync(path, 'utf8')
const countOf = (source, needle) => source.split(needle).length - 1

const SHELL_FILE = 'src/features/admin/BannerAdsSectionPage.jsx'
const shell = read(SHELL_FILE)
const css = read('src/index.css')
const html = read('index.html')

/** The body of a source file with its comments taken out. */
const code = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/[^\n]*/g, '$1 ')

// ── 1. Токени й шрифт ───────────────────────────────────────────────────────
console.log('Токени оболонки:')

const tokenValue = (name) => {
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`))
  return match ? match[1].trim() : ''
}
const hexOf = (name) => {
  const match = tokenValue(name).match(/#[0-9a-fA-F]{6}/)
  return match ? match[0] : ''
}

check('токен `--color-parchment` існує і є hex-кольором', /^#[0-9a-fA-F]{6}$/.test(hexOf('color-parchment')), tokenValue('color-parchment'))
check(
  'токен `--font-mono` веде на IBM Plex Mono',
  tokenValue('font-mono').includes('IBM Plex Mono'),
  tokenValue('font-mono'),
)
check(
  'шрифт IBM Plex Mono справді завантажується в index.html',
  html.includes('family=IBM+Plex+Mono'),
  (html.match(/family=[^"&]+/g) || []).join(' '),
)
check(
  '`@theme` лишився одним блоком, а не другим файлом стилів',
  countOf(css, '@theme') === 1 && countOf(css, '@import "tailwindcss"') === 1,
)

// Колір у компоненті — це помилка: палітра живе в токенах.
check(
  'оболонка не пише жодного hex-кольору',
  !/#[0-9a-fA-F]{3,8}\b/.test(code(shell)),
  (code(shell).match(/#[0-9a-fA-F]{3,8}\b/g) || []).join(', '),
)
check(
  'оболонка малює темний гросбух токенами, а не рампами Tailwind',
  ['bg-dark', 'bg-graphite', 'border-line-dark', 'text-gold', 'text-champagne', 'text-parchment', 'text-pewter'].every(
    (utility) => shell.includes(utility),
  ),
  ['bg-dark', 'bg-graphite', 'border-line-dark', 'text-gold', 'text-champagne', 'text-parchment', 'text-pewter']
    .filter((utility) => !shell.includes(utility))
    .join(', '),
)
check(
  'шапка й рейка не є білою карткою',
  !/\bbg-surface\b|\bbg-white\b/.test(code(shell)),
  (code(shell).match(/\bbg-(surface|white)\b/g) || []).join(', '),
)
check(
  'світла волосяна лінія `border-line` не протікає в темну оболонку',
  !/border-line(?![-a-z])/.test(code(shell)),
)

// ── 2. Контраст теплого чорнила ─────────────────────────────────────────────
const luminance = (hex) => {
  const channels = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
  const linear = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}
const contrast = (a, b) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (high + 0.05) / (low + 0.05)
}
const ratio = (ink, surface) => Math.round(contrast(hexOf(ink), hexOf(surface)) * 10) / 10

console.log('\nКонтраст темного гросбуха:')
check(
  `parchment на dark — ${ratio('color-parchment', 'color-dark')}:1 (≥ 7)`,
  ratio('color-parchment', 'color-dark') >= 7,
)
check(
  `pewter на graphite — ${ratio('color-pewter', 'color-graphite')}:1 (≥ 4.5)`,
  ratio('color-pewter', 'color-graphite') >= 4.5,
)
check(
  `gold на dark — ${ratio('color-gold', 'color-dark')}:1 (≥ 4.5)`,
  ratio('color-gold', 'color-dark') >= 4.5,
)
check(
  `champagne на dark — ${ratio('color-champagne', 'color-dark')}:1 (≥ 7)`,
  ratio('color-champagne', 'color-dark') >= 7,
)

// ── 3. Карта вкладок ────────────────────────────────────────────────────────
const bannerNav = await import(pathToFileURL(resolve('src/features/admin/bannerAdsNav.js')).href)
const { BANNER_ADS_TABS, BANNER_ADS_ROOT_PATH, bannerAdsPath } = bannerNav

console.log('\nКарта розділу:')
check('вкладок рівно п’ять', BANNER_ADS_TABS.length === 5, String(BANNER_ADS_TABS.length))
check(
  'порядок — як у завданні: банери · місця · ціни · статистика · оплата',
  BANNER_ADS_TABS.map((tab) => tab.id).join(' ') === 'banners slots pricing stats payment',
  BANNER_ADS_TABS.map((tab) => tab.id).join(' '),
)
check(
  'у кожної вкладки є підпис, іконка й пояснення для підпису під рейкою',
  BANNER_ADS_TABS.every((tab) => tab.label && tab.hint && Array.isArray(tab.icon)),
)

// ── 4. Рендер оболонки ──────────────────────────────────────────────────────
const config = JSON.parse(read('admin.config.json'))
const entryPath = join(ROOT, 'tmp', '.banner-shell-check-entry.jsx')
const bundlePath = join(ROOT, 'tmp', '.banner-shell-check-bundle.mjs')
writeFileSync(
  entryPath,
  `import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BannerAdsSectionPage from ${JSON.stringify(resolve(SHELL_FILE))}

globalThis.fetch = async () => new Response('[]', { headers: { 'Content-Type': 'application/json' } })

const config = JSON.parse(${JSON.stringify(JSON.stringify({ resources: config.resources, groups: config.groups }))})
const page = (path) =>
  renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/admin/banner-ads/:tab"
          element={<BannerAdsSectionPage resources={config.resources} groups={config.groups} />}
        />
        <Route
          path="/admin/banner-ads/:tab/:view"
          element={<BannerAdsSectionPage resources={config.resources} groups={config.groups} />}
        />
      </Routes>
    </MemoryRouter>,
  )

export const pages = {
  banners: page('/admin/banner-ads/banners'),
  slots: page('/admin/banner-ads/slots'),
  pricing: page('/admin/banner-ads/pricing'),
  stats: page('/admin/banner-ads/stats'),
  payment: page('/admin/banner-ads/payment'),
}
`,
)

await build({
  entryPoints: [entryPath],
  outfile: bundlePath,
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  loader: { '.js': 'jsx', '.jsx': 'jsx' },
  external: ['react', 'react-dom', 'react-dom/server', 'react-router-dom', 'react/jsx-runtime'],
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
})

const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect does nothing on the server')) return
  realError(...args)
}
const { pages } = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)
console.error = realError

for (const path of [entryPath, bundlePath]) {
  try {
    unlinkSync(path)
  } catch {
    /* вже прибрано */
  }
}

console.log('\nОболонка на кожній вкладці:')

const RAIL = 'aria-label="Розділи банерної реклами"'
const GOLD_LINE = 'from-champagne via-gold to-brass-deep'

/**
 * The rail itself — from its own label to the `</nav>` that closes it.
 *
 * The tabs below the rail («Усі банери», «Ціни та знижки») wear a second,
 * quieter rail of their own for the views, and it marks its open view with the
 * same `aria-current`. A check that counted the whole page would therefore
 * count two open tabs on those screens — so every measurement below is taken
 * inside THIS nav, where exactly one tab is open.
 */
const railOf = (markup) => {
  const at = markup.indexOf(RAIL)
  if (at < 0) return ''
  const end = markup.indexOf('</nav>', at)
  return markup.slice(at, end < 0 ? at + 4000 : end)
}

check(
  'рейка п’яти вкладок є на всіх п’яти екранах',
  Object.values(pages).every((markup) => markup.includes(RAIL)),
  Object.entries(pages).filter(([, markup]) => !markup.includes(RAIL)).map(([name]) => name).join(', '),
)
check(
  'на кожній вкладці рівно один `h1`',
  Object.values(pages).every((markup) => (markup.match(/<h1[\s>]/g) || []).length === 1),
  Object.entries(pages)
    .map(([name, markup]) => `${name}:${(markup.match(/<h1[\s>]/g) || []).length}`)
    .join(', '),
)
check(
  '`h1` набраний «паперовим» чорнилом у display-кеглі, а не чорним на білому',
  Object.values(pages).every((markup) => /<h1[^>]*class="[^"]*text-parchment/.test(markup)),
)

const hrefs = BANNER_ADS_TABS.map((tab) => `href="${bannerAdsPath(tab.id)}"`)
const order = Object.fromEntries(
  Object.entries(pages).map(([name, markup]) => [
    name,
    hrefs.map((href) => railOf(markup).indexOf(href)).filter((at) => at >= 0),
  ]),
)
check(
  'усі п’ять адрес вкладок є в рейці кожної вкладки',
  Object.values(order).every((positions) => positions.length === 5),
  Object.entries(order).filter(([, positions]) => positions.length !== 5).map(([name]) => name).join(', '),
)
check(
  'вкладки стоять у порядку карти, а не в порядку випадку',
  Object.values(order).every(
    (positions) => positions.every((at, index) => index === 0 || at > positions[index - 1]),
  ),
)
check(
  'номери гросбуха 01…05 є в рейці',
  Object.values(pages).every((markup) =>
    ['>01<', '>02<', '>03<', '>04<', '>05<'].every((figure) => railOf(markup).includes(figure)),
  ),
)
check(
  'відкрита вкладка одна — `aria-current="page"`',
  Object.values(pages).every((markup) => countOf(railOf(markup), 'aria-current="page"') === 1),
  Object.entries(pages)
    .map(([name, markup]) => `${name}:${countOf(railOf(markup), 'aria-current="page"')}`)
    .join(', '),
)
check(
  'золоте підкреслення є лише в неї (дві золоті риски: тик шапки + підкреслення)',
  Object.values(pages).every((markup) => countOf(markup, GOLD_LINE) === 2),
  Object.entries(pages)
    .map(([name, markup]) => `${name}:${countOf(markup, GOLD_LINE)}`)
    .join(', '),
)
check(
  'у відкритої вкладки підкреслення справді є, у решти — прозоре',
  Object.values(pages).every((markup) => {
    const rail = railOf(markup)
    const at = rail.indexOf('aria-current="page"')
    return at > 0 && rail.slice(at, at + 900).includes(GOLD_LINE) && countOf(rail, 'bg-transparent') > 0
  }),
)
check(
  'під рейкою — один рядок про те, що вкладка містить',
  Object.values(pages).every((markup) => {
    const at = markup.indexOf(RAIL)
    const rail = markup.slice(at, at + 6000)
    return BANNER_ADS_TABS.some((tab) => rail.includes(tab.hint)) || markup.includes(BANNER_ADS_TABS[0].hint)
  }),
)
check(
  'рейка гортається у власному вікні, а не тягне сторінку',
  Object.values(pages).every((markup) => markup.includes('table-scroll') && markup.includes('tabindex="0"')),
)

// ── 5. Телефон ──────────────────────────────────────────────────────────────
console.log('\nТелефон:')

const bare = code(shell)
check(
  'у файлі немає фіксованих ширин, ширших за телефон',
  !/w-\[(3[89]\d|[4-9]\d\d|\d{4,})px\]/.test(bare),
  (bare.match(/w-\[[^\]]+\]/g) || []).join(', '),
)
check('оболонка не ставить `overflow-x` на себе', !/overflow-x-/.test(bare))
check(
  'шапка не росте в постер (жодного `text-2xl` і більше)',
  !/\btext-(2xl|3xl|4xl|5xl|6xl)\b/.test(bare),
  (bare.match(/\btext-(2xl|3xl|4xl|5xl|6xl)\b/g) || []).join(', '),
)
check('шапка тримає три рядки тексту', countOf(bare, '<p ') + countOf(bare, '<p>') >= 3)

// ── 6. Одні двері в меню ────────────────────────────────────────────────────
console.log('\nМеню:')

const adminNav = await import(pathToFileURL(resolve('src/features/admin/adminNav.js')).href)
const { buildNav, CUSTOM_LINKS, BANNER_ADS_REPLACES } = adminNav

const sections = buildNav(config.resources || {}, config.groups || [], CUSTOM_LINKS)
const items = sections.flatMap((section) => section.items)

// Автоматично, а не списком: будь-яка колекція, чий ПІДПИС каже «банер» чи
// «реклама», мусить або належати розділу, або не потрапити в меню. Нова
// банерна колекція в admin.config.json не може тихо додати шосту дверь.
//
// Дивимось на підпис, а не на опис: «Категорії головної» згадують банер у
// поясненні («плитки під банером»), але це екран головної сторінки, не реклама.
const advertising = Object.entries(config.resources || {}).filter(([, spec]) =>
  /банер|реклам/i.test(String(spec.label || '')),
)
check(
  'у конфігурації справді є банерні колекції',
  advertising.length >= 4,
  advertising.map(([name]) => name).join(', '),
)
const leaked = advertising
  .map(([name]) => name)
  .filter((name) => !BANNER_ADS_REPLACES.includes(name) && items.some((item) => item.name === name))
check(
  'жодна банерна колекція не стала рядком бічної панелі',
  leaked.length === 0,
  leaked.join(', '),
)
check(
  'у меню немає жодного пункту, що веде всередину розділу повз нього',
  !items.some((item) => String(item.to || '').startsWith(`${BANNER_ADS_ROOT_PATH}/`)),
  items.filter((item) => String(item.to || '').startsWith(`${BANNER_ADS_ROOT_PATH}/`)).map((item) => item.to).join(', '),
)
check(
  'підпис «Банерна реклама» в меню не повторюється',
  items.filter((item) => item.label === 'Банерна реклама').length === 0,
  items.filter((item) => item.label === 'Банерна реклама').map((item) => item.name).join(', '),
)
check(
  '«Просування» (VIP/ТОП) лишилося своїм пунктом — крок його не чіпав',
  items.some((item) => item.to === '/admin/promotions/settings'),
)

const app = read('src/features/admin/AdminApp.jsx')
check('у шалі рівно один вхід у розділ', countOf(app, '<BannerAdsNavGroup') === 1)
check(
  'жодної мертвої адреси розділу в шалі',
  !/to="\/admin\/(banners|adSlots|adBanners|bannerRequests)"/.test(app),
)

// ── Підсумок ────────────────────────────────────────────────────────────────
console.log(
  failures === 0
    ? '\nУсе гаразд: токени на місці, оболонка темна й компактна, п’ять вкладок, одні двері.'
    : `\nПровалено перевірок: ${failures}`,
)
process.exitCode = failures === 0 ? 0 : 1
