// Scratch probe: start the render step in the background so it can outlive one
// command, writing its output to tmp/probe-<heap>.log.
//   node tmp/daemon-probe.mjs 256 [tmp/mem-timeline.mjs]
import { spawn } from 'node:child_process'
import { openSync } from 'node:fs'

const heap = process.argv[2] || '320'
const script = process.argv[3] || 'tmp/mem-timeline.mjs'
const log = openSync(`tmp/probe-${heap}.log`, 'w')

const child = spawn(process.execPath, [script], {
  env: { ...process.env, NODE_OPTIONS: `--max-old-space-size=${heap}` },
  stdio: ['ignore', log, log],
  detached: true,
})
child.unref()
console.log(`started pid=${child.pid} heap=${heap} script=${script} log=tmp/probe-${heap}.log`)
process.exit(0)
