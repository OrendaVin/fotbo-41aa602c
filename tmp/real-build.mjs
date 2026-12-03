import { spawn } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'

// Runs the project's real `npm run build`, reporting:
//  - peak of the whole cgroup (what the container killer watches; includes page cache)
//  - peak sum of RSS of every node process (the part the killer cannot reclaim)
//  - how many processes the kernel actually killed during the run
const readNum = (p) => {
  try {
    return Number(readFileSync(p, 'utf8').trim())
  } catch {
    return 0
  }
}
const oomKills = () => {
  try {
    const events = readFileSync('/sys/fs/cgroup/memory.events', 'utf8')
    const m = events.match(/oom_kill (\d+)/)
    return m ? Number(m[1]) : 0
  } catch {
    return 0
  }
}

const killBefore = oomKills()
const t0 = Date.now()
const child = spawn('npm', ['run', 'build'], { stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.on('data', (d) => process.stdout.write(d))
child.stderr.on('data', (d) => process.stderr.write(d))

const nodeRss = () => {
  let total = 0
  let n = 0
  for (const dir of readdirSync('/proc')) {
    if (!/^\d+$/.test(dir)) continue
    try {
      if (!readFileSync(`/proc/${dir}/cmdline`, 'utf8').includes('node')) continue
      const m = readFileSync(`/proc/${dir}/status`, 'utf8').match(/VmRSS:\s+(\d+) kB/)
      if (m) {
        total += Number(m[1])
        n += 1
      }
    } catch {}
  }
  return { total, n }
}

let peakCgroup = 0
let peakNode = 0
let peakNodeCount = 0
const timer = setInterval(() => {
  const cur = readNum('/sys/fs/cgroup/memory.current')
  if (cur > peakCgroup) peakCgroup = cur
  const { total, n } = nodeRss()
  if (total > peakNode) {
    peakNode = total
    peakNodeCount = n
  }
}, 100)

child.on('close', (code, signal) => {
  clearInterval(timer)
  console.log(`\n[real] exit=${code} signal=${signal} elapsed=${((Date.now() - t0) / 1000).toFixed(1)}s`)
  console.log(`[real] peak node RSS total = ${(peakNode / 1024).toFixed(0)} MB across ${peakNodeCount} procs`)
  console.log(`[real] peak cgroup memory    = ${(peakCgroup / 1048576).toFixed(0)} MB of 512 MB (page cache included)`)
  console.log(`[real] oom kills during run  = ${oomKills() - killBefore}`)
})
