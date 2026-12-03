// ── THE BANNER PICTURE'S DOOR — ПРИЙМАЛЬНА ПЕРЕВІРКА ───────────────────────
//
//   node scripts/banner-image-upload-check.mjs
//
// Завдання, частина 4: «Зображення банера». Ця перевірка стосується ОДНІЄЇ
// частини — завантаження, перевірки й збереження одного файлу. Вона доводить те,
// на що власник спирається, коли натискає «Обрати файл»:
//
//   1. ЩО ЦЕ ЗА ФАЙЛ — читаються БАЙТИ, а не назва. Справжні PNG, JPEG, WEBP і
//      GIF упізнаються; текстовий файл, перейменований на `banner.png`, — ні.
//   2. РОЗМІР КАРТИНКИ — ширина й висота беруться з самого файлу (IHDR, SOF,
//      VP8X, дескриптор GIF), тому в базу потрапляє те, що рекламодавець
//      справді надіслав, а не те, що про нього сказав браузер.
//   3. ОДНА ДВЕРКА — `/api/banner-form/image`, не загальний `/api/upload`
//      (той приймає 250 МБ і відео для фото товарів). Дверка закрита для
//      неавторизованих, обмежена налаштуваннями форми й повертає url + розміри.
//   4. ВІДМОВА ПРИБИРАЄ ФАЙЛ — після відмови в `public/uploads` не лишається
//      нічого, тому жоден рядок банера не може вказати на «майже картинку».
//   5. ОДИН ФАЙЛ НА ВСІ ЕКРАНИ — у відповіді немає нічого «мобільного», а у
//      формі рівно одне поле файлу.
//   6. ПОСИЛАННЯ НА ЗОБРАЖЕННЯ — банера можна зберегти лише з адресою файлу
//      сайту або http(s)-адресою; `javascript:` відхиляється.
//   7. ПРОПОРЦІЯ — місце саме каже, який макет потрібен, а розбіжність дає
//      попередження (не відмову), бо сайт показує картинку цілком.
//
// db.json і public/uploads знімаються перед запуском і повертаються назад:
// тестових файлів і рядків у базі власника не лишається.
//
// Запускає СПРАВЖНІЙ сервер тим самим маршрутом, яким ходить панель.

import { spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
process.chdir(ROOT)

const PORT = process.env.CHECK_PORT || String(6300 + Math.floor(Math.random() * 200))
const BASE = `http://127.0.0.1:${PORT}`
const DB_BACKUP = readFileSync('db.json', 'utf8')
const CONFIG = JSON.parse(readFileSync('admin.config.json', 'utf8'))
const UPLOADS = resolve(ROOT, 'public', 'uploads')

let failures = 0
const check = (name, ok, extra = '') => {
  if (ok) {
    console.log(`  ✓ ${name}`)
    return true
  }
  failures += 1
  console.log(`  ✗ ${name}${extra ? ` — ${extra}` : ''}`)
  return false
}
const sleep = (ms) => new Promise((done) => setTimeout(done, ms))
const url = (file) => pathToFileURL(resolve(ROOT, file)).href
const read = (file) => readFileSync(resolve(ROOT, file), 'utf8')

// ── 1. The rules, on their own ─────────────────────────────────────────────
const {
  BANNER_IMAGE_MAX_MB,
  bannerImageRules,
  bannerImageUploadError,
  checkBannerImageUpload,
  detectBannerImageMime,
  imageRatioFit,
  imageRefProblem,
  imageSizeOfBuffer,
  mimeOfImageName,
  slotRatioHint,
  validateBannerImagePick,
} = await import(url('src/lib/bannerImageRules.js'))
const { bannerFitWarning, formSettings, validateImageFile } = await import(url('src/lib/bannerSchedule.js'))

const db = JSON.parse(DB_BACKUP)
const settings = formSettings(db.bannerFormSettings || [])
const rules = bannerImageRules(settings)

// ── Real files, built byte by byte ─────────────────────────────────────────
//
// A PNG is a signature, an IHDR, a deflated IDAT and an IEND. Building one here
// means the test carries a REAL picture of a known size instead of a fixture
// nobody can check, and the same is true of the minimal JPEG/WEBP/GIF below.
const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

const crc32 = (buffer) => {
  let crc = -1
  for (let i = 0; i < buffer.length; i += 1) crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ -1) >>> 0
}

const pngChunk = (type, data) => {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([length, body, crc])
}

const makePng = (width, height) => {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // truecolour
  const row = Buffer.alloc(1 + width * 3, 0x1a)
  row[0] = 0 // filter: none
  const raw = Buffer.concat(Array.from({ length: height }, () => row))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

const makeJpeg = (width, height) => {
  const app0 = Buffer.concat([
    Buffer.from([0xff, 0xe0, 0x00, 0x10]),
    Buffer.from('JFIF\0', 'latin1'),
    Buffer.from([1, 1, 0, 0, 1, 0, 1, 0, 0]),
  ])
  const sof = Buffer.alloc(19)
  sof[0] = 0xff
  sof[1] = 0xc0
  sof.writeUInt16BE(17, 2)
  sof[4] = 8
  sof.writeUInt16BE(height, 5)
  sof.writeUInt16BE(width, 7)
  sof[9] = 3
  for (let i = 0; i < 3; i += 1) {
    sof[10 + i * 3] = i + 1
    sof[11 + i * 3] = 0x11
    sof[12 + i * 3] = 0
  }
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, sof, Buffer.from([0xff, 0xd9])])
}

const makeWebp = (width, height) => {
  const payload = Buffer.alloc(10)
  payload[0] = 0x10 // alpha flag
  payload.writeUIntLE(width - 1, 4, 3)
  payload.writeUIntLE(height - 1, 7, 3)
  const chunk = Buffer.concat([Buffer.from('VP8X', 'latin1'), Buffer.alloc(4), payload])
  chunk.writeUInt32LE(payload.length, 4)
  const body = Buffer.concat([Buffer.from('WEBP', 'latin1'), chunk])
  const header = Buffer.alloc(8)
  header.write('RIFF', 0, 'latin1')
  header.writeUInt32LE(body.length, 4)
  return Buffer.concat([header, body])
}

const makeGif = (width, height) => {
  const buffer = Buffer.alloc(13)
  buffer.write('GIF89a', 0, 'latin1')
  buffer.writeUInt16LE(width, 6)
  buffer.writeUInt16LE(height, 8)
  return Buffer.concat([buffer, Buffer.from([0x3b])])
}

console.log('\n1. Що це за файл — читаються байти')
const PNG = makePng(1200, 600)
const JPEG = makeJpeg(1200, 600)
const WEBP = makeWebp(1200, 600)
const GIF = makeGif(1200, 600)
const TEXT = Buffer.from('<html><body>не картинка</body></html>', 'utf8')

check('PNG упізнається за сигнатурою', detectBannerImageMime(PNG) === 'image/png')
check('JPEG упізнається за FF D8 FF', detectBannerImageMime(JPEG) === 'image/jpeg')
check('WEBP упізнається за RIFF…WEBP', detectBannerImageMime(WEBP) === 'image/webp')
check('GIF упізнається за GIF89a', detectBannerImageMime(GIF) === 'image/gif')
check('текстовий файл не вважається зображенням', detectBannerImageMime(TEXT) === '')

console.log('\n2. Розмір береться з файлу')
check('PNG 1200 × 600 прочитано', (() => {
  const size = imageSizeOfBuffer(PNG)
  return size.width === 1200 && size.height === 600
})(), JSON.stringify(imageSizeOfBuffer(PNG)))
check('JPEG 1200 × 600 прочитано з SOF', (() => {
  const size = imageSizeOfBuffer(JPEG)
  return size.width === 1200 && size.height === 600
})(), JSON.stringify(imageSizeOfBuffer(JPEG)))
check('WEBP 1200 × 600 прочитано з VP8X', (() => {
  const size = imageSizeOfBuffer(WEBP)
  return size.width === 1200 && size.height === 600
})(), JSON.stringify(imageSizeOfBuffer(WEBP)))
check('GIF 1200 × 600 прочитано з дескриптора', (() => {
  const size = imageSizeOfBuffer(GIF)
  return size.width === 1200 && size.height === 600
})(), JSON.stringify(imageSizeOfBuffer(GIF)))
check('побитий файл дає 0 × 0, а не вигадане число', (() => {
  const size = imageSizeOfBuffer(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
  return size.width === 0 && size.height === 0
})())

console.log('\n3. Відмови серверної перевірки')
const verdictOf = (name, bytes, extra = {}) =>
  checkBannerImageUpload(
    { originalName: name, filename: name, size: bytes.length, head: bytes, ...extra },
    rules
  )

const good = verdictOf('banner.png', PNG)
check('справжній PNG приймається з розміром', good.ok && good.width === 1200 && good.height === 600, good.error)
check(
  'тип у відповіді — знайдений у байтах, а не заявлений',
  good.ok && good.mimeType === 'image/png',
  good.ok ? good.mimeType : good.error
)
const renamed = verdictOf('banner.png', TEXT)
check('текст із назвою .png відхиляється', !renamed.ok && /не зображення|Формат/i.test(renamed.error), renamed.error)
const mismatched = verdictOf('banner.jpg', PNG)
check('PNG із назвою .jpg відхиляється', !mismatched.ok && /вміст/i.test(mismatched.error), mismatched.error)
const empty = verdictOf('banner.png', Buffer.alloc(0))
check('порожній файл відхиляється', !empty.ok && /порожн/i.test(empty.error), empty.error)
const huge = verdictOf('banner.png', PNG, { size: (rules.maxFileSizeMb + 1) * 1024 * 1024 })
check('завеликий файл відхиляється з межею', !huge.ok && /МБ/.test(huge.error), huge.error)
check(
  'межа з налаштувань не може бути піднята вище стелі',
  bannerImageRules({ maxFileSizeMb: 500 }).maxFileSizeMb === BANNER_IMAGE_MAX_MB,
  String(bannerImageRules({ maxFileSizeMb: 500 }).maxFileSizeMb)
)
check(
  'повідомлення про формат перелічує дозволені',
  /PNG|JPG|WEBP/.test(rules.formatMessage),
  rules.formatMessage
)

console.log('\n4. Перевірка до відправки (те, що бачить адміністратор)')
check(
  'PNG приймається у формі',
  validateBannerImagePick({ name: 'banner.png', type: 'image/png', size: 2 * 1024 * 1024 }, settings).ok
)
check(
  'стара функція форми відповідає так само, як сервер',
  validateImageFile({ name: 'banner.png', type: 'image/png', size: 2 * 1024 * 1024 }, settings).ok
)
check(
  'текстовий файл відхиляється ще у формі',
  !validateBannerImagePick({ name: 'banner.txt', type: 'text/plain', size: 2048 }, settings).ok &&
    !validateBannerImagePick({ name: 'banner.txt', type: '', size: 2048 }, settings).ok
)

console.log('\n5. Адреса картинки')
check('файл сайту приймається', imageRefProblem('/uploads/1796080738704-278761fb.png') === '')
check('http-адреса приймається', imageRefProblem('https://example.com/a.png') === '')
check('javascript: відхиляється', Boolean(imageRefProblem('javascript:alert(1)')))
check('порожнє значення не лається', imageRefProblem('') === '')

console.log('\n6. Пропорція місця')
const hint = slotRatioHint({ width: 1200, height: 200 })
check('місце називає свій макет і пропорцію', /1200 × 200/.test(hint.text) && hint.ratioLabel === '6:1', hint.text)
check(
  'розбіжність пропорції — попередження, не відмова',
  imageRatioFit({ imageWidth: 600, imageHeight: 600 }, { width: 1200, height: 200 }).level === 'warn'
)
check(
  'та сама пропорція — збіг',
  imageRatioFit({ imageWidth: 1200, imageHeight: 200 }, { width: 1200, height: 200 }).level === 'ok'
)
check(
  'стара функція попередження відповідає так само',
  bannerFitWarning({ imageWidth: 600, imageHeight: 600 }, { width: 1200, height: 200 }).level === 'warn'
)
check('розмір, якого немає, — без попереджень', imageRatioFit({}, { width: 1200, height: 200 }).level === 'none')

console.log('\n7. Нічого «мобільного»')
check(
  'у правилах немає окремого мобільного типу чи ключа',
  !Object.keys(rules).some((key) => /mobile|phone|tablet/i.test(key))
)

// ── 8. The real door, on the real server ───────────────────────────────────
console.log('\n8. Дверка /api/banner-form/image на живому сервері')

const uploadsBefore = new Set(readdirSync(UPLOADS))
const server = spawn(process.execPath, ['server.js'], {
  env: { ...process.env, PORT, TELEGRAM_DISABLE: '1' },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let ready = false
let serverErrors = ''
server.stdout.on('data', (chunk) => {
  if (chunk.toString().includes(`server on ${PORT}`)) ready = true
})
server.stderr.on('data', (chunk) => {
  serverErrors += chunk.toString()
})

const json = async (path, { token, method = 'GET', body } = {}) => {
  const response = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

const uploadFile = async (buffer, name, type, token) => {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type }), name)
  const response = await fetch(`${BASE}/api/banner-form/image`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })
  return { status: response.status, body: await response.json().catch(() => null) }
}

let tempFiles = []

try {
  for (let i = 0; i < 200 && !ready; i += 1) await sleep(100)
  check('сервер піднявся', ready, serverErrors.slice(0, 300))

  if (ready) {
    const captcha = await json('/captcha')
    const login = await json('/admin/login', {
      method: 'POST',
      body: { password: CONFIG.password, captchaId: captcha.body?.id, captchaAnswer: '1' },
    })
    const token = login.body?.token || ''
    check('вхід адміністратора', Boolean(token), login.body?.error || `HTTP ${login.status}`)

    const anonymous = await uploadFile(PNG, 'banner.png', 'image/png', '')
    check('без токена дверка закрита', anonymous.status === 401, `HTTP ${anonymous.status}`)

    const uploaded = await uploadFile(PNG, 'market-banner.png', 'image/png', token)
    const file = uploaded.body || {}
    check(
      'справжній PNG 1200 × 600 завантажено',
      uploaded.status === 201 && file.width === 1200 && file.height === 600,
      `${uploaded.status} ${JSON.stringify(file).slice(0, 160)}`
    )
    check(
      'адреса — файл сайту під /uploads',
      /^\/uploads\/[\w.-]+$/.test(String(file.url || '')) && existsSync(join(UPLOADS, String(file.url).replace('/uploads/', ''))),
      String(file.url)
    )
    check('назва файлу повернулася адміністратору', file.originalName === 'market-banner.png', String(file.originalName))
    check('тип у відповіді — image/png', file.mimeType === 'image/png', String(file.mimeType))
    if (file.url) tempFiles.push(join(UPLOADS, String(file.url).replace('/uploads/', '')))

    const disguised = await uploadFile(TEXT, 'banner.png', 'image/png', token)
    check(
      'текст під назвою .png відхилено сервером',
      disguised.status === 400 && /не зображення|Формат/i.test(String(disguised.body?.error || '')),
      `${disguised.status} ${disguised.body?.error || ''}`
    )

    const wrongName = await uploadFile(PNG, 'banner.jpg', 'image/jpeg', token)
    check(
      'PNG під назвою .jpg відхилено сервером',
      wrongName.status === 400 && /вміст/i.test(String(wrongName.body?.error || '')),
      `${wrongName.status} ${wrongName.body?.error || ''}`
    )

    const video = await uploadFile(Buffer.from('not a picture at all, just words'), 'banner.txt', 'text/plain', token)
    check(
      'текстовий файл відхилено до запису',
      video.status === 400,
      `${video.status} ${video.body?.error || ''}`
    )

    const bigBuffer = Buffer.concat([PNG, Buffer.alloc(rules.maxBytes)])
    const tooBig = await uploadFile(bigBuffer, 'huge.png', 'image/png', token)
    check(
      'завеликий файл відхилено з межею у повідомленні',
      tooBig.status === 400 && /МБ/.test(String(tooBig.body?.error || '')),
      `${tooBig.status} ${tooBig.body?.error || ''}`
    )

    const options = await json('/banner-form/options', { token })
    const images = options.body?.images || {}
    check(
      'форма отримує правила картинки з сервера',
      images.formatsLabel && images.maxFileSizeMb > 0 && Array.isArray(images.allowedMimeTypes),
      JSON.stringify(images).slice(0, 160)
    )
    check('окремого мобільного завантаження немає', images.mobileUploadRequired === false)

    // The record may only carry an address that is a picture of this site or of
    // an addressed server: a `javascript:` value in `<img src>` is refused by the
    // very same rule the form prints under the field.
    const badReference = await json('/banner-form/banners', {
      token,
      method: 'POST',
      body: {
        title: 'Перевірка картинки',
        pageId: 'catalog',
        pageType: 'catalog',
        pagePath: '/catalog',
        slotKey: 'catalog',
        imageUrl: 'javascript:alert(1)',
        publish: true,
      },
    })
    check(
      'сервер відхиляє небезпечну адресу картинки',
      badReference.status === 400 && Boolean(badReference.body?.errors?.imageUrl),
      `${badReference.status} ${JSON.stringify(badReference.body?.errors || {}).slice(0, 120)}`
    )

    // Nothing refused may be left behind: the folder is a catalogue of pictures
    // the site can really draw.
    const after = readdirSync(UPLOADS).filter((name) => !uploadsBefore.has(name))
    const stray = after.filter((name) => !tempFiles.some((path) => path.endsWith(name)))
    check('після відмов у папці не лишилося файлів', stray.length === 0, stray.join(', '))
  }
} finally {
  server.kill()
  await sleep(200)
  // The owner's database and folder come back exactly as they were.
  writeFileSync('db.json', DB_BACKUP)
  tempFiles.forEach((path) => {
    try {
      rmSync(path, { force: true })
    } catch {
      /* nothing to remove */
    }
  })
}

console.log(
  failures === 0
    ? '\nУсі перевірки пройдено: картинка приходить через одну дверку й перевіряється за байтами.\n'
    : `\nПровалено перевірок: ${failures}\n`
)
process.exit(failures === 0 ? 0 : 1)
