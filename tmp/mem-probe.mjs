// Scratch probe: run the render step and watch the memory it really uses.
// Not part of the app. Usage: node tmp/mem-probe.mjs 320
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'

const heap = process.argv[2] || '320'
const started = Date.now()
const child = spawn(process.execPath, ['tmp/mem-timeline.mjs'], {
  env: { ...process.env, NODE_OPTIONS: `--max-old-space-size=${heap}` },
  stdio: ['ignore', 'inherit', 'inherit'],
})

let peakSelf = 0
let peakCgroup = 0
const sample = () => {
  try {
    const status = readFileSync(`/proc/${child.pid}/status`, 'utf8')
    const m = status.match(/^VmRSS:\s+(\d+) kB/m)
    if (m) peakSelf = Math.max(peakSelf, Number(m[1]))
  } catch {}
  try {
    peakCgroup = Math.max(peakCgroup, Number(readFileSync('/sys/fs/cgroup/memory.current', 'utf8')))
  } catch {}
}
const timer = setInterval(sample, 150)

child.on('exit', (code, signal) => {
  clearInterval(timer)
  console.log(
    `\n[probe] exit=${code} signal=${signal}  peak build RSS=${(peakSelf / 1024).toFixed(0)} MB  ` +
      `peak container=${(peakCgroup / 1048576).toFixed(0)} MB  ${((Date.now() - started) / 1000).toFixed(0)}s`
  )
})
