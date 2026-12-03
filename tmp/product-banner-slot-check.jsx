// Перевірка місця «Тов-баннер» на сторінці оголошення.
//
//   npx esbuild tmp/product-banner-slot-check.jsx --bundle --platform=node \
//       --format=esm --outfile=tmp/.pb-slot.mjs && node tmp/.pb-slot.mjs
//
// Малює сам компонент (react-dom/server) тим самим правилом, яким його малює
// сторінка, і перевіряє чотири стани:
//   · немає банера / строк минув / показ вимкнено → у розмітці НІЧОГО;
//   · чинний банер → рамка, підпис «Реклама», <picture> із source для телефона,
//     зображення 1200 × 200, пропорція 6:1 на ПК і 2:1 на телефоні;
//   · зовнішнє посилання → target=_blank + rel sponsored;
//   · внутрішнє посилання → звичайне посилання сайту (без нової вкладки).
// Другий блок питань — до правила з src/lib/productBanner.js і до публічної
// відповіді сервера: що саме сторінка отримує з /api/product-banner.
//
// Нічого не пише в db.json і не змінює дані сайту.
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

import { ProductBanner } from '../src/components/ads/ProductBannerSlot.jsx'
import {
  publicProductBanner,
  liveProductBanner,
} from '../src/lib/productBanner.js'

// React nags about useLayoutEffect in every server render of a router; the
// harness only wants real failures on screen.
const quiet = console.error
console.error = (...args) => {
  if (String(args[0]).includes('useLayoutEffect')) return
  quiet(...args)
}

let failures = 0
const check = (name, ok, detail = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return
  }
  failures += 1
  console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
}

const DAY = 24 * 60 * 60 * 1000
const now = Date.now()
const iso = (ms) => new Date(ms).toISOString()

const render = (banner) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(ProductBanner, { banner }))
  )

const live = {
  id: 'pb-1',
  name: 'Бокс Amazon на 20 кг — від 1 200 ₴',
  imageDesktopUrl: '/uploads/1794863420984-b54b7cc3.jpg',
  imageMobileUrl: '/uploads/1794863560417-4aff34b1.jpg',
  linkUrl: '/catalog?category=boxes',
  external: false,
  startsAt: iso(now - DAY),
  endsAt: iso(now + 3 * DAY),
}

console.log('Місце на сторінці оголошення — розмітка')

// ── 1. Empty place ───────────────────────────────────────────────────────────
check('немає банера — порожньо', render(null) === '')
check('банер без зображення — порожньо', render({ ...live, imageDesktopUrl: '', imageMobileUrl: '' }) === '')

// ── 2. Term and switch ───────────────────────────────────────────────────────
check(
  'строк минув — порожньо',
  render({ ...live, endsAt: iso(now - 60 * 1000) }) === ''
)
check('показ вимкнено — порожньо', render({ ...live, enabled: false }) === '')
check('показ ще не почався — порожньо', render({ ...live, startsAt: iso(now + DAY) }) === '')

// ── 3. The live banner ───────────────────────────────────────────────────────
const html = render(live)
check('чинний банер — блок намальовано', html.includes('<aside'), html.slice(0, 120))
check('підпис «Реклама» є', html.includes('Реклама'))
check('одне місце — одна рамка', (html.match(/<picture>/g) || []).length === 1)
check('широке зображення 1200 × 200', html.includes('width="1200"') && html.includes('height="200"'))
check('зображення для телефона через <picture>', html.includes('max-width: 639px') && html.includes('/uploads/1794863560417-4aff34b1.jpg'))
check('пропорція ПК 6:1 і телефона 2:1', html.includes('aspect-[2/1]') && html.includes('aspect-[6/1]'))
check('зображення ліниве (не гальмує сторінку)', html.includes('loading="lazy"'))
check('внутрішнє посилання — сторінка сайту', html.includes('href="/catalog?category=boxes"') && !html.includes('target="_blank"'))
check('підпис для читача екрана', html.includes('aria-label="Реклама: Бокс Amazon на 20 кг'))

// ── 4. A banner to another site ──────────────────────────────────────────────
const outbound = render({ ...live, linkUrl: 'https://example.com/promo', external: true })
check('зовнішнє посилання — нова вкладка', outbound.includes('target="_blank"'))
check('зовнішнє посилання — rel sponsored', outbound.includes('noopener noreferrer sponsored'))

// ── 5. Only one picture uploaded ─────────────────────────────────────────────
const onlyWide = render({ ...live, imageMobileUrl: '' })
check('лише широке зображення — показується на будь-якому екрані', onlyWide.includes('/uploads/1794863420984-b54b7cc3.jpg') && !onlyWide.includes('<source'))

// ── 6. What the server hands the page ────────────────────────────────────────
console.log('')
console.log('Що сторінка отримує з /api/product-banner')

const payload = publicProductBanner(live, now)
check('чинний банер віддається', Boolean(payload), JSON.stringify(payload))
check('широке зображення в відповіді', payload?.imageDesktopUrl === live.imageDesktopUrl)
check('зображення для телефона в відповіді', payload?.imageMobileUrl === live.imageMobileUrl)
check('посилання в відповіді', payload?.linkUrl === live.linkUrl)
check('строк у відповіді', Boolean(payload?.endsAt))
check(
  'два чинні банери — показується ОДИН (без дублів)',
  (() => {
    const second = { ...live, id: 'pb-2', startsAt: iso(now - 2 * 60 * 60 * 1000) }
    const winner = liveProductBanner([live, second], now)
    return Boolean(winner) && ['pb-1', 'pb-2'].includes(winner.id)
  })()
)
check(
  'строк минув — сторінка отримує null, а не порожню рамку',
  publicProductBanner({ ...live, endsAt: iso(now - DAY) }, now) === null
)
check(
  'показ вимкнено — сторінка отримує null',
  publicProductBanner({ ...live, enabled: false }, now) === null
)

console.log('')
console.log(failures === 0 ? 'Усі перевірки пройдено' : `Провалено: ${failures}`)
if (failures) process.exitCode = 1
