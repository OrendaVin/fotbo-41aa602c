// Quick integration check for the cabinet's «Повідомлення» section.
//
//   node tmp/account-messages-render.mjs
//
// The cabinet needs a signed-in session, and a static render has none — so this
// check does the two things that CAN be proven without a browser:
//   1. the cabinet renders a real page for a guest (not an empty <main>), and
//   2. the section is actually wired: the tab, its panel and the short address
//      are all present in the source that the router mounts.

import { mkdtempSync, readFileSync } from 'fs'
import { tmpdir } from 'os'
import { join, resolve, dirname } from 'path'
import { pathToFileURL, fileURLToPath } from 'url'
import { build } from 'esbuild'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const HARNESS = `
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import AccountPage from './src/features/account/AccountPage.jsx'
import AccountTabRedirect from './src/features/account/AccountTabRedirect.jsx'

const screen = (path, element, pattern) =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: [path] },
      React.createElement(Providers, null,
        React.createElement(Routes, null,
          React.createElement(Route, { path: pattern || path, element })))),
  )

export const html = {
  cabinet: () => screen('/account?tab=messages&conversation=c1', React.createElement(AccountPage), '/account'),
  redirect: () => screen('/account/messages', React.createElement(AccountTabRedirect), '/account/messages'),
}
`

const dir = mkdtempSync(join(tmpdir(), 'acct-msg-'))
const out = join(dir, 'bundle.mjs')
await build({
  stdin: { contents: HARNESS, resolveDir: ROOT, loader: 'jsx', sourcefile: 'h.jsx' },
  bundle: true,
  format: 'esm',
  platform: 'node',
  packages: 'external',
  outfile: out,
  jsx: 'automatic',
  logLevel: 'error',
})

globalThis.window = globalThis.window || {
  addEventListener() {},
  removeEventListener() {},
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  innerWidth: 1440,
  scrollTo() {},
}
globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: 'нема сесії' }) })
console.error = () => {}

const mod = await import(pathToFileURL(out).href)

let failures = 0
const check = (name, ok, extra = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
}

// 1. The route the cabinet is mounted on still renders a page for a guest.
const cabinet = mod.html.cabinet()
check('кабінет рендериться (гість бачить свою сторінку)', cabinet.length > 200, `${cabinet.length} символів`)
check('кабінет не тягне сторінку вбік', !cabinet.includes('w-screen'))

check('коротка адреса /account/messages не падає', typeof mod.html.redirect() === 'string')

// 2. The section is wired: tab → panel, and the short address → the tab.
const page = readFileSync('src/features/account/AccountPage.jsx', 'utf8')
check('вкладка «Повідомлення» є в навігації кабінету', /id: 'messages'[\s\S]{0,120}label: 'Повідомлення'/.test(page))
check('вкладка показує панель чату', page.includes("{activeTab === 'messages' && <AccountChatPanel />}"))
check('вкладка має лічильник непрочитаних', /unreadMessages > 0 \? String\(unreadMessages\)/.test(page))

const redirect = readFileSync('src/features/account/AccountTabRedirect.jsx', 'utf8')
check('адреса /account/messages → вкладка messages', redirect.includes("'/account/messages': 'messages'"))

const router = readFileSync('src/app/router.jsx', 'utf8')
check('маршрут зареєстрований у router.jsx', router.includes('path="/account/messages"'))
check('повноекранний чат лишився на /messages/:id', router.includes('path="/messages/:id"'))

const panel = readFileSync('src/features/account/AccountChatPanel.jsx', 'utf8')
check('відкритий діалог живе в адресі (?conversation=)', panel.includes("params.get('conversation')"))
check('на телефоні список змінюється ниткою', panel.includes("activeId ? 'hidden lg:block' : 'block'"))
check('панель не малює власну широку колонку', !panel.includes('max-w-6xl'))

console.log(`\n${failures === 0 ? 'УСЕ ПРОЙДЕНО' : `ПРОВАЛЕНО: ${failures}`}`)
process.exit(failures === 0 ? 0 : 1)
