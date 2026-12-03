// Дрібне прибирання: сіди більше не кладуть токен бота в db.json — його місце
// в змінній середовища TELEGRAM_BOT_TOKEN.
import { readFileSync, writeFileSync } from 'fs'

let a = readFileSync('scripts/seed-payment-settings.mjs', 'utf8')
a = a.replace(
  `  // The bot stays off until the owner pastes a token: a site must never send
  // messages on behalf of a bot nobody connected.
  enabled: currentTelegram.enabled === true,
  botToken: String(currentTelegram.botToken || ''),`,
  `  // The bot stays off until the owner switches it on. The TOKEN is not part of
  // this row — it lives in the TELEGRAM_BOT_TOKEN environment variable.
  enabled: currentTelegram.enabled === true,`
)
a = a.replace(
  `    telegram.botToken ? 'задано' : 'відсутній'`,
  `    process.env.TELEGRAM_BOT_TOKEN ? 'задано у змінній середовища' : 'не задано'`
)
writeFileSync('scripts/seed-payment-settings.mjs', a)

let b = readFileSync('scripts/seed-tariff-orders.mjs', 'utf8')
b = b.replace(
  `    enabled: telegram.enabled === true,
    botToken: telegram.botToken || '',`,
  `    enabled: telegram.enabled === true,`
)
writeFileSync('scripts/seed-tariff-orders.mjs', b)

console.log('seeds updated')
