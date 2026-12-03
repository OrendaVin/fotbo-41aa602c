// Cleanup: stop test servers left behind by interrupted check runs.
import { readdirSync, readFileSync } from 'fs'

const ports = new Set(process.argv.slice(2).map(String))
let killed = 0

for (const entry of readdirSync('/proc')) {
  if (!/^\d+$/.test(entry)) continue
  if (Number(entry) === process.pid) continue
  let cmd = ''
  try {
    cmd = readFileSync(`/proc/${entry}/cmdline`, 'utf8').replace(/\0/g, ' ').trim()
  } catch {
    continue
  }
  if (!/server\.js/.test(cmd)) continue
  let env = ''
  try {
    env = readFileSync(`/proc/${entry}/environ`, 'utf8')
  } catch {
    continue
  }
  const port = /(?:^|\0)PORT=(\d+)/.exec(env)?.[1] || ''
  if (ports.size && !ports.has(port)) continue
  try {
    process.kill(Number(entry), 'SIGKILL')
    killed += 1
    console.log('killed', entry, 'port', port)
  } catch (error) {
    console.log('failed', entry, error.message)
  }
}
console.log('killed total', killed)
