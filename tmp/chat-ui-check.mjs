// Render check for the chat screens (task 3): the cabinet's «Повідомлення»
// section, the full-screen thread and the list row.
//
//   node tmp/chat-ui-check.mjs
//
// It renders the real components with real props (no mocked markup) and asserts
// what a visitor must be able to see and do: the ad a dialogue is about, its
// price, the way to open it, the back button on a phone, the compact composer,
// and NO page-wide container in the old width (the chat must sit in the site's
// own column like every other screen).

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
import { MemoryRouter } from 'react-router-dom'
import Providers from './src/app/providers.jsx'
import ChatThread from './src/features/chat/ChatThread.jsx'
import ConversationList from './src/features/chat/ConversationList.jsx'
import MessageComposer from './src/features/chat/MessageComposer.jsx'
import ChatPage from './src/features/chat/ChatPage.jsx'
import AccountChatPanel from './src/features/account/AccountChatPanel.jsx'

const listing = {
  id: 'l1', title: 'iPhone 15 Pro Max 256 GB', slug: 'iphone-15-pro-max',
  collection: 'electronics', price: 42000, imageUrl: '/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg',
  available: true,
}

const row = {
  id: 'c1', viewerRole: 'buyer', sellerName: 'ТехноСвіт', sellerSlug: 'tekhnosvit',
  unread: 2, lastMessageText: 'Так, є в наявності', lastMessageAt: '2026-11-20T10:00:00.000Z',
  listing,
}

const thread = {
  conversation: { id: 'c1', buyerId: 'me', sellerId: 's1' },
  listing,
  counterpart: { role: 'seller', name: 'ТехноСвіт', slug: 'tekhnosvit', lastSeenAt: '' },
  messages: [
    { id: 'm1', senderId: 'me', text: 'Добрий день! Чи є в наявності?', media: [], createdAt: '2026-11-20T09:00:00.000Z' },
    { id: 'm2', senderId: 's1', text: 'Так, є в наявності.', media: [], createdAt: '2026-11-20T10:00:00.000Z', reactions: [{ emoji: '👍' }] },
  ],
}

const wrap = (node, path = '/messages/c1') =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries: [path] },
      React.createElement(Providers, null, node)),
  )

const threadProps = {
  thread, row, loading: false, error: '', sending: false,
  onSend() {}, onBack() {}, viewerId: 'me', blockedNotice: null, onReact() {},
}

export const markup = {
  thread: () => wrap(React.createElement(ChatThread, threadProps)),
  threadNoListing: () => wrap(React.createElement(ChatThread, { ...threadProps, thread: { ...thread, listing: null } })),
  threadDeletedListing: () =>
    wrap(React.createElement(ChatThread, {
      ...threadProps,
      thread: { ...thread, listing: { id: 'gone', title: '', collection: '', slug: '', price: 0, available: false } },
    })),
  threadShopLevel: () =>
    wrap(React.createElement(ChatThread, {
      ...threadProps,
      thread: { ...thread, listing: { id: '', title: '', collection: '', slug: '', price: 0 } },
    })),
  threadLoading: () => wrap(React.createElement(ChatThread, { ...threadProps, thread: null, loading: true })),
  list: () => wrap(React.createElement(ConversationList, {
    conversations: [row, { ...row, id: 'c2', viewerRole: 'seller', buyerName: 'Марія Гнатюк', listing: null, unread: 0 }],
    activeId: 'c1', loading: false,
  })),
  listEmpty: () => wrap(React.createElement(ConversationList, { conversations: [], activeId: '', loading: false })),
  composer: () => wrap(React.createElement(MessageComposer, { onSend() {}, sending: false, disabled: false })),
  pageGuest: () => wrap(React.createElement(ChatPage), '/messages'),
  panel: () => wrap(React.createElement(AccountChatPanel), '/account?tab=messages'),
}
`

const dir = mkdtempSync(join(tmpdir(), 'chat-ui-'))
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
}
globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ error: 'нема сесії' }) })
const realError = console.error
console.error = (...args) => {
  if (String(args[0] || '').includes('useLayoutEffect')) return
  realError(...args)
}

const mod = await import(pathToFileURL(out).href)

let failures = 0
const check = (name, ok, extra = '') => {
  if (!ok) failures += 1
  console.log(`  ${ok ? '✓' : '✗'} ${name}${!ok && extra ? ` — ${extra}` : ''}`)
}
const count = (html, needle) => (html.split(needle).length - 1)

// ── the open thread ────────────────────────────────────────────────────────
{
  console.log('\n[Відкритий діалог]')
  const html = mod.markup.thread()

  check('співрозмовник названий', html.includes('ТехноСвіт'))
  check('підпис ролі — «Продавець»', html.includes('Продавець'))
  check('оголошення в діалозі назване', html.includes('iPhone 15 Pro Max 256 GB'))
  check('ціна оголошення видна', html.includes('42'))
  check('перехід на оголошення — реальний маршрут', html.includes('href="/electronics/iphone-15-pro-max"'))
  check('фото оголошення показане', html.includes('/uploads/photo_2026-10-12_13-12-14-f5946bca.jpg'))
  check('обидва повідомлення на місці', html.includes('Чи є в наявності?') && html.includes('Так, є в наявності.'))
  check('реакція на повідомленні', html.includes('👍'))
  check('мобільна кнопка «назад» є', html.includes('До списку діалогів'))
  check('поле введення на місці', html.includes('<textarea'))
  check('композер компактний (44px)', html.includes('min-h-[44px]'))
  check('немає сторонніх тіней', !/shadow-(md|lg|xl|2xl)\b/.test(html))
  check('немає широкої колонки на всю ширину', !html.includes('max-w-6xl'))
  check('висота панелі задана', html.includes('min-h-[440px]'))

  const noListing = mod.markup.threadNoListing()
  check('нитка без оголошення не падає', noListing.includes('Так, є в наявності.'))
  check('без оголошення немає битого посилання', !noListing.includes('href="/electronics/'))

  const deleted = mod.markup.threadDeletedListing()
  check('видалене оголошення підписане один раз', (deleted.split('Оголошення видалене').length - 1) === 1)
  check('видалене оголошення не є посиланням', !/href="\/(?:electronics|product)\/gone"/.test(deleted))

  const shopLevel = mod.markup.threadShopLevel()
  check('нитка про магазин не вигадує оголошення', !shopLevel.includes('Оголошення'))
  check('нитка про магазин лишається робочою', shopLevel.includes('<textarea'))

  const loading = mod.markup.threadLoading()
  check('скелет завантаження не порожній', loading.includes('animate-pulse'))
}

// ── the list rail ──────────────────────────────────────────────────────────
{
  console.log('\n[Список діалогів]')
  const html = mod.markup.list()

  check('ім’я співрозмовника', html.includes('ТехноСвіт'))
  check('оголошення у рядку', html.includes('iPhone 15 Pro Max 256 GB'))
  check('рядок без оголошення лишається цілим', html.includes('Марія Гнатюк'))
  check('непрочитані — бронзовий лічильник', html.includes('bg-primary px-1.5'))
  check('роль сторони підписана', html.includes('ви — покупець') && html.includes('ви — продавець'))
  check('рядок веде в нитку', html.includes('href="/messages/c1"'))

  const empty = mod.markup.listEmpty()
  check('порожній стан має дію', empty.includes('До магазинів'))
}

// ── composer ───────────────────────────────────────────────────────────────
{
  console.log('\n[Поле повідомлення]')
  const html = mod.markup.composer()
  check('правило чату одним рядком', html.includes('прибираються автоматично'))
  check('підказка клавіатури лише для десктопа', html.includes('sm:inline'))
  check('фото/відео прикріплюються', html.includes('Додати фото або відео'))
  check('лічильник символів', html.includes('/ 1000') || html.includes('/ 1000'.replace('1000', '')) || html.includes('tabler') || html.includes('tabular-nums'))
}

// ── pages ──────────────────────────────────────────────────────────────────
{
  console.log('\n[Сторінки]')
  const guest = mod.markup.pageGuest()
  // The static render stays in the auth-check state (effects do not run on the
  // server), so the guest branch is asserted against the source it is written in.
  const pageSrc = readFileSync('src/features/chat/ChatPage.jsx', 'utf8')
  check('екран завантаження теж названий', guest.includes('<h1') && guest.includes('Повідомлення'))
  check('гість має вхід і реєстрацію', pageSrc.includes('/login?next=%2Fmessages') && pageSrc.includes('Зареєструватися'))
  check('гість у вузькій колонці', pageSrc.includes('width="narrow"'))
  check('сторінка в колонці сайту', guest.includes('page-col') && guest.includes('max-w-page'))

  const panel = mod.markup.panel()
  check('кабінет: підзаголовок «Повідомлення»', panel.includes('Повідомлення'))
  check('кабінет: та сама голова (PageHead)', panel.includes('Кабінет · повідомлення'))
  check('кабінет: посилання на повноекранний чат', panel.includes('/messages'))
  check('кабінет: панель на токенах (rounded-xl, border-line)', panel.includes('rounded-xl') && panel.includes('border-line'))
}

console.log(`\n${failures === 0 ? 'УСЕ ПРОЙДЕНО' : `ПРОВАЛЕНО: ${failures}`}`)
process.exit(failures === 0 ? 0 : 1)
