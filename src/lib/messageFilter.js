// Message filter for the buyer ↔ seller chat.
//
// The chat lives entirely on the site: buyers and sellers must not be able to
// move the conversation to Telegram, Viber, WhatsApp, Instagram, a phone call
// or an external link. This module is the single source of truth for that rule
// and it runs on the SERVER (server.js imports it) before a message is stored —
// so a message can never reach the database unfiltered, whatever the browser
// sends. The same helper is used by the UI to warn the sender before sending.
//
// It is a pure function: no React, no DOM, no fetch.

// Each rule masks what it finds with MASK and records a human label (Ukrainian)
// that the chat shows in the "blocked" notice.
const MASK = '•••'

const RULES = [
  {
    key: 'telegram',
    label: 'посилання на Telegram',
    re: /(?:(?:https?:\/\/)?(?:t\.me|telegram\.me|telegram\.org|telegram\.dog|tg:\/\/))[^\s]*/gi,
  },
  {
    key: 'email',
    label: 'електронна пошта',
    re: /[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}/g,
  },
  {
    key: 'link',
    label: 'зовнішнє посилання',
    // A full URL, or a bare domain with a common TLD ("example.com", "box.ua.shop").
    re: /(?:https?:\/\/|www\.)[^\s]+|(?<![\p{L}\d-])(?:[a-z0-9][a-z0-9-]{0,62}\.)+(?:com|ua|net|org|io|me|info|biz|shop|site|online|top|xyz|link|pro|store|app|dev|co)(?![\p{L}\d])/giu,
  },
  {
    key: 'handle',
    label: 'нікнейм через @',
    re: /(^|[\s(.,;:!?])@[a-zA-Z0-9_.]{3,}/g,
  },
  {
    key: 'phone',
    label: 'номер телефону',
    // 9+ digits, optionally grouped with spaces, dashes, brackets or a plus.
    re: /\+?\d(?:[\s\-()]?\d){8,}/g,
  },
  {
    key: 'messenger',
    label: 'назва месенджера',
    // \b does not work for Cyrillic in JS, so the word edges are spelled out.
    re: /(?<![\p{L}])(?:telegram|телеграм\p{L}*|телеґрам\p{L}*|viber|вайбер\p{L}*|whatsapp|вотсап\p{L}*|instagram|інстаграм\p{L}*|инстаграм\p{L}*|signal)(?![\p{L}])/giu,
  },
]

export const MAX_MESSAGE_LENGTH = 1000

/**
 * Clean a chat message.
 * @param {string} raw what the sender typed
 * @returns {{ text: string, blocked: boolean, blockedReason: string, reasons: string[] }}
 *   `text` is the message with every forbidden fragment masked, `blocked` says
 *   whether anything had to be masked, `blockedReason` is a ready-to-show
 *   Ukrainian sentence listing what was removed.
 */
export function filterMessage(raw) {
  const original = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim()
    .slice(0, MAX_MESSAGE_LENGTH)

  let text = original
  const reasons = []

  for (const rule of RULES) {
    rule.re.lastIndex = 0
    if (!rule.re.test(text)) continue
    rule.re.lastIndex = 0
    text = text.replace(rule.re, (match, prefix) => {
      // The @handle rule captures the character before the handle — keep it.
      if (rule.key === 'handle') return `${prefix || ''}${MASK}`
      return MASK
    })
    if (!reasons.includes(rule.label)) reasons.push(rule.label)
  }

  // Tidy up the masked result: no runs of masks, no stray spaces.
  text = text
    .replace(/(?:•{3}[\s,.;:!?-]*){2,}/g, `${MASK} `)
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim()

  return {
    text,
    blocked: reasons.length > 0,
    blockedReason: reasons.length
      ? `Прибрано: ${reasons.join(', ')}. Домовляйтеся тут, у чаті — так ваше замовлення захищене.`
      : '',
    reasons,
  }
}

/** True when the text contains something the chat does not allow. */
export function hasForbiddenContent(raw) {
  return filterMessage(raw).blocked
}
