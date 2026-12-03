// `node scripts/build-memory-check.mjs`
//
// The build container is capped at 512 MB: when the production build needs
// more, the kernel SIGKILLs it and the only thing the log shows is "Killed"
// right after "rendering chunks". This script runs the real `npm run build`
// and prints the memory picture for THIS build (npm + sh + vite + esbuild),
// so a future change that makes the build heavier shows up immediately
// instead of as an unexplained kill. The knobs that keep it inside the cap
// are documented in vite.config.js (tailwind `optimize: false`,
// `target: 'esnext'`) and in package.json (`--max-old-space-size`).
//
// Reports:
//  - peak RSS of the build's own process tree (the memory the killer cannot
//    reclaim: V8 heap + node baseline + the esbuild service)
//  - peak of the whole cgroup (page cache included, so it normally sits at
//    the cap; it is only useful when it is far below it)
//  - how many processes the kernel actually killed during the run
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'

const readNum = (path) => {
  try {
    return Number(readFileSync(path, 'utf8').trim())
  } catch {
    return 0
  }
}

const oomKills = () => {
  try {
    const m = readFileSync('/sys/fs/cgroup/memory.events', 'utf8').match(/oom_kill (\d+)/)
    return m ? Number(m[1]) : 0
  } catch {
    return 0
  }
}

const rssOf = (pid) => {
  try {
    const m = readFileSync(`/proc/${pid}/status`, 'utf8').match(/VmRSS:\s+(\d+) kB/)
    return m ? Number(m[1]) : 0
  } catch {
    return 0
  }
}

const childrenOf = (pid) => {
  try {
    const list = readFileSync(`/proc/${pid}/task/${pid}/children`, 'utf8').trim()
    return list ? list.split(/\s+/).map(Number) : []
  } catch {
    return []
  }
}

const treeRss = (pid, seen = new Set()) => {
  if (seen.has(pid)) return 0
  seen.add(pid)
  let total = rssOf(pid)
  for (const kid of childrenOf(pid)) total += treeRss(kid, seen)
  return total
}

const killBefore = oomKills()
const t0 = Date.now()
const child = spawn('npm', ['run', 'build'], { stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.on('data', (d) => process.stdout.write(d))
child.stderr.on('data', (d) => process.stderr.write(d))

let peakTree = 0
let peakCgroup = 0
const timer = setInterval(() => {
  peakTree = Math.max(peakTree, treeRss(child.pid))
  peakCgroup = Math.max(peakCgroup, readNum('/sys/fs/cgroup/memory.current'))
}, 500)

child.on('close', (code, signal) => {
  clearInterval(timer)
  const mb = (kb) => `${(kb / 1024).toFixed(0)} MB`
  console.log(`\n[build-memory] exit=${code}${signal ? ` signal=${signal}` : ''} in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
  console.log(`[build-memory] peak RSS of the build tree = ${mb(peakTree)}`)
  console.log(`[build-memory] peak cgroup memory          = ${(peakCgroup / 1048576).toFixed(0)} MB of 512 MB`)
  console.log(`[build-memory] oom kills during the run    = ${oomKills() - killBefore}`)
  if (code !== 0) process.exitCode = 1
})
