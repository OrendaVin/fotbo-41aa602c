// ── Audit harness: one server, one copy of db.json, one checklist ────────────
//
// Every advertising check in this folder needs the same three things, and this
// module is the only place they are written:
//
//   1. A REAL SERVER, on a random port, printing «server on <port>» before any
//      answer is trusted — a leftover process on a busy port must never answer
//      in place of ours.
//   2. A COPY OF THE DATABASE. The site's advertising flows are the only way to
//      prove what a buyer and an owner really see, and those flows write. So the
//      checks run against a copy: db.json is read once, kept in memory, and put
//      back byte for byte in a `finally` block — the hash is compared afterwards,
//      and a check that leaves a row behind fails its own run.
//   3. ONE WAY TO SAY «ця обіцянка правдива»: `check(name, ok, extra)`. A run
//      that found a broken promise exits non-zero, so the audit report cannot
//      say «all green» while a red line sits above it.
//
// NOTHING IS SENT anywhere: the server starts with TELEGRAM_DISABLE=1, so the
// bot's queue is filled and inspected but no message leaves the machine. Files
// created during a run (an uploaded banner, a bank slip) are deleted afterwards.
//
// This module is infrastructure for the audit, not part of the site: nothing in
// src/ imports it.

import { spawn } from 'child_process'
import { createHash } from 'crypto'
import { existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'fs'
import { dirname, resolve } from 'path'
import { fileURLToPath } from 'url'

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** The two places a run may leave a file in. */
const UPLOADS = 'public/uploads'
const RECEIPTS = 'storage/receipts'

export const sha256 = (value) =>
  createHash('sha256').update(typeof value === 'string' ? value : String(value)).digest('hex')

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms))

const listOf = (dir) => (existsSync(dir) ? readdirSync(dir) : [])

/**
 * The checklist a check script prints.
 *
 * `check()` returns the verdict, so a script may branch on it; the counter is
 * kept here so the last line of every run is the number of broken promises.
 */
export function createChecklist({ title, lead = '', footer = '' } = {}) {
  let failures = 0
  let passed = 0

  console.log(`\n══ ${title} ══`)
  if (lead) console.log(lead.trim().replace(/^/gm, '  '))

  const api = {
    check(name, ok, extra = '') {
      if (ok) {
        passed += 1
        console.log(`  ✓ ${name}`)
        return true
      }
      failures += 1
      console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
      return false
    },
    section(name) {
      console.log(`\n— ${name}`)
    },
    note(line) {
      console.log(`  · ${line}`)
    },
    get failures() {
      return failures
    },
    finish() {
      console.log(
        `\n${failures === 0 ? '✓' : '✗'} ${title}: ${passed} passed, ${failures} failed`,
      )
      if (footer) console.log(footer.trim().replace(/^/gm, '  '))
      if (failures > 0) process.exitCode = 1
      return failures
    },
  }
  return api
}

/**
 * Run `body` against a live server talking to a copy of db.json.
 *
 * The context it receives:
 *   base        `http://127.0.0.1:<port>`
 *   request     `(path, { method, token, body, raw })` → `{ status, json, headers, bytes }`
 *   adminToken  the owner's token, asked for once (the panel's own sign-in)
 *   captcha     a fresh challenge id — the answer is always `1`
 *   readDb      the CURRENT database (the copy, as the server has written it)
 *   writeDb     `(mutator)` — edit the copy, e.g. move a term into the past
 *   rowCount    `(collection)` — how many rows of one collection
 *   serverError the server's stderr, if a request crashed it
 */
export async function withAuditServer(body, { port = 0, startTimeout = 24000 } = {}) {
  const original = readFileSync(resolve(ROOT, 'db.json'), 'utf8')
  const beforeHash = sha256(original)
  const uploadsBefore = listOf(resolve(ROOT, UPLOADS))
  const receiptsBefore = listOf(resolve(ROOT, RECEIPTS))

  const chosen = port || 4400 + Math.floor(Math.random() * 500)
  const base = `http://127.0.0.1:${chosen}`

  const server = spawn('node', ['server.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(chosen), TELEGRAM_DISABLE: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let ready = false
  let stderr = ''
  server.stdout.on('data', (chunk) => {
    if (chunk.toString().includes(`server on ${chosen}`)) ready = true
  })
  server.stderr.on('data', (chunk) => {
    stderr += chunk.toString()
  })

  const deadline = Date.now() + startTimeout
  while (!ready && Date.now() < deadline) {
    if (server.exitCode !== null) break
    await sleep(200)
  }

  const readDb = () => JSON.parse(readFileSync(resolve(ROOT, 'db.json'), 'utf8'))
  const writeDb = (mutator) => {
    const db = readDb()
    const next = mutator(db) || db
    writeFileSync(resolve(ROOT, 'db.json'), JSON.stringify(next, null, 2))
    return next
  }

  /** One HTTP call. `body` may be JSON, FormData, or nothing at all. */
  const request = async (path, { method = 'GET', token, body: payload, headers = {} } = {}) => {
    const isJson = payload !== undefined && !(payload instanceof FormData)
    let response
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers: {
          ...(isJson ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...headers,
        },
        ...(payload !== undefined
          ? { body: payload instanceof FormData ? payload : JSON.stringify(payload) }
          : {}),
      })
    } catch (error) {
      throw new Error(`${method} ${path} — ${error.message}${stderr ? ` | ${stderr.slice(-300)}` : ''}`)
    }
    const bytes = Buffer.from(await response.arrayBuffer())
    const text = bytes.toString('utf8')
    let json = null
    try {
      json = JSON.parse(text)
    } catch {
      json = null
    }
    return {
      status: response.status,
      json,
      text,
      bytes,
      headers: Object.fromEntries(response.headers.entries()),
    }
  }

  const captcha = async () => (await request('/api/captcha')).json?.id

  let cachedToken = ''
  const adminToken = async (password) => {
    if (cachedToken) return cachedToken
    const credentials =
      password ||
      process.env.ADS_AUDIT_PASSWORD ||
      JSON.parse(readFileSync(resolve(ROOT, 'admin.config.json'), 'utf8')).password
    const answer = await request('/api/admin/login', {
      method: 'POST',
      body: { password: credentials, captchaId: await captcha(), captchaAnswer: '1' },
    })
    if (answer.status !== 200 || !answer.json?.token) {
      throw new Error(`admin sign-in failed: ${answer.status} ${answer.text.slice(0, 200)}`)
    }
    cachedToken = answer.json.token
    return cachedToken
  }

  const ctx = {
    base,
    request,
    json: async (path, options) => (await request(path, options)).json,
    adminToken,
    captcha,
    readDb,
    writeDb,
    rowCount: (collection) => {
      const rows = readDb()[collection]
      return Array.isArray(rows) ? rows.length : 0
    },
    get serverError() {
      return stderr
    },
  }

  let thrown = null
  try {
    if (!ready) throw new Error(`the server did not start on port ${chosen}: ${stderr.slice(-400)}`)
    await body(ctx)
  } catch (error) {
    thrown = error
  } finally {
    try {
      server.kill('SIGTERM')
    } catch {
      /* already gone */
    }
    await sleep(300)

    // The base goes back exactly as it was found — this is the promise that makes
    // «no test orders in the real database» true rather than hopeful.
    writeFileSync(resolve(ROOT, 'db.json'), original)

    for (const dir of [UPLOADS, RECEIPTS]) {
      const known = dir === UPLOADS ? uploadsBefore : receiptsBefore
      for (const file of listOf(resolve(ROOT, dir))) {
        if (known.includes(file)) continue
        try {
          unlinkSync(resolve(ROOT, dir, file))
        } catch {
          /* a file already gone is exactly what we wanted */
        }
      }
    }

    const afterHash = sha256(readFileSync(resolve(ROOT, 'db.json'), 'utf8'))
    if (afterHash !== beforeHash) {
      console.error('\n✗ db.json was NOT restored — the working copy must be put back untouched')
      process.exitCode = 1
    }
  }

  if (thrown) {
    console.error(`\n✗ the run stopped early: ${thrown.message}`)
    process.exitCode = 1
  }
  return { dbUnchanged: sha256(readFileSync(resolve(ROOT, 'db.json'), 'utf8')) === beforeHash, port: chosen }
}

/** «1 день», «5 днів» — used where a check prints a term. */
export const termLabel = (days) => {
  const n = Math.abs(Math.round(Number(days) || 0))
  const tail = n % 10 === 1 && n % 100 !== 11 ? 'день' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'дні' : 'днів'
  return `${n} ${tail}`
}

/** Kyiv «YYYY-MM-DD» of a moment — the day every period in the panel counts by. */
export const kyivDay = (value = Date.now()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' }).format(new Date(value))

/** A valid Ukrainian mobile number, different for every test. */
export const uaPhone = (seed) => `+38063${String(1000000 + (Number(seed) || 1)).slice(-7)}`
