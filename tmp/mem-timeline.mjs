// Scratch probe: the same render step, but it prints a memory timeline so we
// can see whether the peak is V8 heap or native (Rollup's parsed ASTs).
import { build } from 'vite'

const mb = (n) => (n / 1048576).toFixed(0)
const start = Date.now()
let peakRss = 0
const timer = setInterval(() => {
  const m = process.memoryUsage()
  peakRss = Math.max(peakRss, m.rss)
  console.log(
    `[mem] ${((Date.now() - start) / 1000).toFixed(1)}s rss=${mb(m.rss)} heapUsed=${mb(m.heapUsed)} ` +
      `heapTotal=${mb(m.heapTotal)} external=${mb(m.external)}`
  )
}, 400)

try {
  await build({
    configFile: 'vite.config.js',
    build: { minify: false, cssMinify: false },
  })
  console.log('[mem] build finished')
} finally {
  clearInterval(timer)
  console.log(`[mem] peak rss=${mb(peakRss)} MB`)
}
