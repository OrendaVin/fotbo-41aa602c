// Scratch probe: the render step with the probe config, plus a memory timeline.
import { build } from 'vite'

const mb = (n) => (n / 1048576).toFixed(0)
const start = Date.now()
const timer = setInterval(() => {
  const m = process.memoryUsage()
  console.log(
    `[mem] ${((Date.now() - start) / 1000).toFixed(1)}s rss=${mb(m.rss)} heapUsed=${mb(m.heapUsed)} ` +
      `heapTotal=${mb(m.heapTotal)} external=${mb(m.external)}`
  )
}, 500)

try {
  await build({ configFile: 'tmp/vite.probe.config.mjs' })
  console.log('[mem] BUILD FINISHED')
} finally {
  clearInterval(timer)
  console.log(`[mem] done after ${((Date.now() - start) / 1000).toFixed(0)}s`)
}
