// «Заблокувати» — one action, reachable from every screen that shows a person.
//
// The owner meets a suspicious account in three places: the buyer's card, the
// order it placed, and the listing it published. In each of them the decision is
// the same — close the site to this e-mail, this phone number, this address or
// this account — so the wording, the validation and the call live here once and
// the screens only say WHICH person they are looking at.
//
// The rules themselves are the server's (see prepareBlock in server.js and
// blockMatches in src/lib/listingValidation.js): this module builds the request
// and turns the answer into a sentence the owner can read.

import { createBlock } from '../../services/moderationApi.js'
import { normalizeBlockValue } from '../../lib/listingValidation.js'

/** The things a block can close, in the owner's words. */
export const BLOCK_CHOICES = [
  {
    type: 'email',
    label: 'Пошта',
    hint: 'Акаунт із цією поштою не зможе увійти, зареєструватися чи подати об’явлення.',
  },
  {
    type: 'phone',
    label: 'Телефон',
    hint: 'Номер зберігається в одному вигляді, тому «067 214 55 08» і «+380672145508» — це одне блокування.',
  },
  {
    type: 'device',
    label: 'Пристрій і браузер',
    hint: 'Закриває доступ із цього браузера на цьому пристрої. Інші люди з таким самим браузером не постраждають.',
  },
  {
    type: 'ip',
    label: 'IP-адреса',
    hint: 'Закриває доступ з цієї адреси. Діє одразу, навіть для вже відкритої сесії.',
  },
  {
    type: 'user',
    label: 'Акаунт',
    hint: 'Найточніше: блокує саме цей акаунт, не зачіпаючи інших людей із тієї ж мережі.',
  },
]

/**
 * What can be blocked about one person, in the order that makes sense: the
 * account first (the most precise), then the contacts that identify them.
 *
 * @param {{ id?: string, name?: string, email?: string, phone?: string, ip?: string, deviceKey?: string, device?: string }} person
 * @returns {Array<{ type: string, label: string, hint: string, value: string, display: string }>}
 */
export function blockOptionsFor(person = {}) {
  const options = []
  const push = (type, value, display) => {
    if (!value) return
    const choice = BLOCK_CHOICES.find((item) => item.type === type)
    options.push({ ...choice, value: String(value), display: display || String(value) })
  }

  push('user', person.id, person.name || person.email || 'Цей акаунт')
  push('email', person.email, person.email)
  push('phone', person.phone, person.phone)
  push('device', person.deviceKey, person.device || 'Цей пристрій')
  push('ip', person.ip, person.ip)

  return options
}

/**
 * Add one block. The server validates the value and stores it in one comparable
 * form, so the panel cannot save two spellings of the same phone number.
 *
 * @param {{ type: string, value: string, label?: string, reason?: string, note?: string, userId?: string }} block
 * @returns {Promise<object>} the stored block
 */
export async function addBlock(block) {
  const type = String(block?.type || '')
  const value = String(block?.value || '').trim()
  if (!value) throw new Error('Немає що блокувати — у цього запису не вказано значення')

  return createBlock({
    type,
    value,
    label: String(block?.label || '').trim(),
    reason: String(block?.reason || '').trim(),
    note: String(block?.note || '').trim(),
    userId: String(block?.userId || ''),
  })
}

/** «+380 67 214 55 08» → «+380672145508» — what the server will actually store. */
export const normalizedPreview = (type, value) => normalizeBlockValue(type, value)

/** The sentence the owner reads after a successful block. */
export function blockConfirmation(block) {
  const choice = BLOCK_CHOICES.find((item) => item.type === block?.type)
  const what = choice?.label?.toLowerCase() || 'запис'
  return `Заблоковано за ${what}: ${block?.value || ''}. Доступ закрито одразу — і на вхід, і на подання об’явлень.`
}
