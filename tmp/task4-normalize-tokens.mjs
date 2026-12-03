/* Task 4 — the last colours and radii outside the design system.
 *
 * The wave that unified the golden «РЕКЛАМА» area moved the screens it touched
 * onto the `danger` / `warn` tokens; the rest of the panel still carried the
 * stock Tailwind ramps (211 places). This pass walks EVERY .jsx of src and
 * applies the translation table of src/design-system.md:
 *
 *   red-50/100/200/300  → danger/10 · /15 · /30 · /40   (tint of the signal)
 *   red-…-900           → danger                       (the ink itself)
 *   amber-*             → warn                          (same rule)
 *
 * and the two smaller scales the system keeps as tokens:
 *
 *   shadow-xl / shadow-2xl → shadow-lift   (the ONE floating shadow)
 *   rounded-[10px] … [15px] → rounded-lg / rounded-xl / rounded-2xl
 *
 * Nothing else is touched: no class is renamed, no element moves, no copy
 * changes. Run it again and it reports zeros.
 */
import { readdirSync, readFileSync, writeFileSync } from 'fs'

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) walk(path, out)
    else if (entry.name.endsWith('.jsx')) out.push(path)
  }
  return out
}

const SHADE = {
  50: '/10',
  100: '/15',
  200: '/30',
  300: '/40',
  400: '/60',
  500: '',
  600: '',
  700: '',
  800: '',
  900: '',
}

const COLORS =
  /\b(bg|text|border|from|to|via|ring|shadow|fill|stroke|divide|placeholder|accent|outline|decoration|caret)-(red|amber)-(\d{2,3})(\/\d{1,3})?\b/g

// Only the radii that are NOT on the scale. `rounded-[3px]` (the chip of a
// drawn bank card) is small enough to be a hairline and is left alone; the
// values below are the ones a person can actually see sitting next to a card.
const RADIUS = /\brounded(-[trblse]{1,2})?-\[(1[0-5]|0\.55rem)px?\]/g

const SHADOW = /\bshadow-(xl|2xl)\b/g

let colorHits = 0
let shadowHits = 0
let radiusHits = 0

for (const file of walk('src')) {
  const before = readFileSync(file, 'utf8')
  let code = before

  code = code.replace(COLORS, (match, util, family, shade) => {
    const token = family === 'red' ? 'danger' : 'warn'
    colorHits += 1
    return `${util}-${token}${SHADE[shade] ?? ''}`
  })

  code = code.replace(SHADOW, () => {
    shadowHits += 1
    return 'shadow-lift'
  })

  code = code.replace(RADIUS, (match, side, raw) => {
    radiusHits += 1
    const px = raw.endsWith('rem') ? Number.parseFloat(raw) * 16 : Number(raw)
    const scale = px >= 14 ? '2xl' : px >= 11 ? 'xl' : 'lg'
    return `rounded${side || ''}-${scale}`
  })

  if (code !== before) writeFileSync(file, code)
}

console.log(`кольорів → токени: ${colorHits}`)
console.log(`тіней → shadow-lift: ${shadowHits}`)
console.log(`радіусів → шкала: ${radiusHits}`)
