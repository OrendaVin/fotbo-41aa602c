// ── MAY THIS BANNER GO ON THE SITE? — ONE GATE, EVERY DOOR ─────────────────
//
// A banner is published through several doors: the form's gold button, the state
// strip of the card, the row in «Усі банери», and — later — whatever else the
// advertising programme grows. Every one of them has to ask the SAME question,
// and the answer has to be the same, or one door becomes the way a link-less,
// picture-less strip reaches a page an advertiser paid for.
//
// The question is asked here, once. `publishGate()` takes ONE banner record — a
// stored row from db.json or the payload a form is about to send — and answers
// with a checklist:
//
//   { ok, checks: [{ key, label, ok, required, value, message, hint }], … }
//
// WHY A CHECKLIST AND NOT A RED BAR. «Перевірте поля» sends the owner hunting a
// form of eight steps for the one field that is wrong. Each row names the fact,
// the value it holds now, and — when it fails — the sentence that says what to
// fix and where the fix lives («розмір задається у вкладці “Місця розміщення”»).
// The panel prints these rows as they are filled in; the server prints the same
// sentences under the same fields.
//
// NOTHING IS DECIDED TWICE. Every verdict below is «the validator produced no
// error for that field» (`validateBannerDraft` in src/lib/bannerSchedule.js — the
// module the save itself runs), never a second copy of the rule. That is what
// keeps the panel from promising a publication the server would refuse, and the
// server from refusing something the panel showed as ready. The two facts the
// validator cannot know are added beside it, with the source passed in:
//
//   the picture   is the file really there?   options.imageExists(url)
//   the money     what does the price list say for this period?  options.quote
//
// BOTH THRESHOLDS, SAID OUT LOUD. The form has TWO buttons, and they promise
// different things: «Зберегти чернетку» works without a picture, a link, a price
// or dates; «Опублікувати» needs every fact. So every row also carries
// `blocksDraft` — the same validator run in draft mode — and the strip can split
// «не збережеться навіть як чернетку» from «бракує лише для публікації».
//
// READINESS IS NOT PUBLICATION. Passing this gate means the banner is FIT to be
// shown; it never puts it on the site by itself. Publication stays an explicit
// decision of the owner (the lifecycle in src/lib/bannerSchedule.js), which is
// why the gate can be run on every keystroke without side effects: it reads, it
// never writes.

import {
  bannerFitWarning,
  bannerStatus,
  formSettings,
  familyPageType,
  isFamilyPageId,
  scheduleLabel,
  validateBannerDraft,
} from './bannerSchedule.js'
import { slotSizeIsSet, slotSizeOf } from './bannerSize.js'
import { pageTypeLabel } from './pageTypes.js'
import { priceLabel } from './promotionPricing.js'

const text = (value) => (value == null ? '' : String(value).trim())

/**
 * The facts a banner stands on, in the order a form fills them in.
 *
 * `fields` are the validator's own field names, so a panel can put the server's
 * complaint under the input that caused it without a second map — and a check
 * added here appears in the panel, in the server's refusal and in the checks
 * script at once.
 */
export const GATE_CHECKS = [
  { key: 'title', fields: ['title'], label: 'Назва', genitive: 'назви' },
  { key: 'page', fields: ['pageId', 'pageType'], label: 'Сторінка', genitive: 'сторінки' },
  { key: 'place', fields: ['slotKey'], label: 'Рекламне місце', genitive: 'рекламного місця' },
  { key: 'size', fields: ['size'], label: 'Розмір місця', genitive: 'розміру місця' },
  { key: 'image', fields: ['imageUrl'], label: 'Зображення', genitive: 'зображення' },
  { key: 'link', fields: ['href'], label: 'Посилання', genitive: 'посилання' },
  { key: 'period', fields: ['startsAt', 'endsAt'], label: 'Строк показу', genitive: 'строку показу' },
  { key: 'price', fields: ['price'], label: 'Вартість', genitive: 'вартості' },
]

const CHECK_META = Object.fromEntries(GATE_CHECKS.map((check) => [check.key, check]))

/** «Каталог · Одяг · Кросівки» — the page of the record, in words, or ''. */
export function gatePageText(row = {}) {
  const label = text(row?.pageLabel)
  const parent = text(row?.parentCategoryLabel)
  if (label || parent) return [parent, label].filter(Boolean).join(' · ')
  const path = text(row?.pagePath)
  if (path) return path
  const family = isFamilyPageId(row?.pageId) ? familyPageType(row.pageId) : ''
  return family ? `Усі сторінки типу «${pageTypeLabel(family)}»` : ''
}

/** A file name out of an address, for the picture row: «banner-catalog.png». */
export function gateFileName(url) {
  const raw = text(url)
  if (!raw) return ''
  const clean = raw.split('?')[0].split('#')[0]
  const parts = clean.split('/')
  return parts[parts.length - 1] || clean
}

/**
 * The amount the price list settled, as a number — the stored copy first, then
 * whatever the caller's own quote says (the form asks the price list live, the
 * server reads the row it already priced).
 */
function amountOf(row = {}, quote = null) {
  const quoted = Number(quote?.final ?? quote?.amount ?? quote?.total)
  if (Number.isFinite(quoted) && quoted > 0) return Math.round(quoted)
  const stored = Math.max(
    Number(row?.priceFinal) || 0,
    Number(row?.price) || 0,
    Number(row?.priceOverride) || 0
  )
  return Number.isFinite(stored) && stored > 0 ? Math.round(stored) : 0
}

/**
 * The gate itself.
 *
 * `row`      a stored banner (db.json → adBanners) or the payload of a form —
 *            both carry the same field names (see BANNER_EDITABLE_FIELDS);
 * `options`:
 *   slots       the places of the site (server: placesOf(db), form: options.slots);
 *   settings    the form's limits (formats, minimum width) — defaults when absent;
 *   now         the moment the question is asked, always passed in;
 *   siblings    the banners already stored (a taken place is a warning, not a
 *               refusal — the strip queues behind the one that stands there);
 *   selfId      the banner being checked, so it is not its own rival;
 *   imageExists a predicate the server supplies to prove the file is on disk;
 *   quote       the price list's answer for this period, when the caller has it
 *               ({ final, finalLabel, baseLabel, discountLabel, hasDiscount, source });
 *   pageText / pictureName  display names, when the caller has nicer ones.
 */
export function publishGate(row = {}, options = {}) {
  const source = row && typeof row === 'object' ? row : {}
  const {
    slots = [],
    settings = null,
    now = Date.now(),
    siblings = [],
    selfId = '',
    imageExists = null,
    quote = null,
    pageText = '',
    pictureName = '',
  } = options

  const places = Array.isArray(slots) ? slots : []
  const stored = Array.isArray(siblings) ? siblings : []
  const common = {
    slots: places,
    settings: formSettings(settings || null),
    now,
    siblings: stored,
    selfId: text(selfId),
  }

  // The two thresholds, from ONE validator: what a publication needs, and what a
  // draft save needs. The second is the first with four facts relaxed.
  const strict = validateBannerDraft(source, { ...common, publish: true })
  const relaxed = validateBannerDraft(source, { ...common, publish: false })
  const errors = strict.errors || {}
  const warnings = strict.warnings || {}
  const draftErrors = relaxed.errors || {}

  // ── The place, and the size it owns ────────────────────────────────────
  const slotKey = text(source.slotKey || source.slot)
  const slot = places.find((candidate) => candidate && (candidate.key === slotKey || candidate.id === slotKey)) || null
  const size = slot ? slotSizeOf(slot) : { width: 0, height: 0 }
  const placeSizeLabel =
    Number(size?.width) > 0 && Number(size?.height) > 0
      ? `${Math.round(Number(size.width))} × ${Math.round(Number(size.height))} px`
      : 'не заданий'

  // ── The picture: stored, well addressed, and really on the disk ─────────
  //
  // The validator refuses an address that is neither a file this site serves nor
  // an addressed picture; the server adds the one fact a browser cannot know —
  // whether the bytes are still there. A banner whose picture was tidied off the
  // server is a broken frame on a page, so it is a blocker, said plainly.
  const imageUrl = text(source.imageUrl)
  let imageProblem = errors.imageUrl || ''
  if (!imageProblem && imageUrl && typeof imageExists === 'function' && !imageExists(imageUrl)) {
    imageProblem = 'Файл зображення не знайдено на сервері — завантажте його ще раз.'
  }
  const fit = bannerFitWarning(
    { imageWidth: source.imageWidth, imageHeight: source.imageHeight },
    slot
  )
  const pictureLabel = text(pictureName) || gateFileName(imageUrl)
  const pixels =
    Number(source.imageWidth) > 0 && Number(source.imageHeight) > 0
      ? `${Math.round(Number(source.imageWidth))} × ${Math.round(Number(source.imageHeight))} px`
      : ''

  // ── The money, as the price list settled it ────────────────────────────
  //
  // The amount is never typed into this module: it is what
  // src/lib/bannerPricing.js settled when the banner was saved (or what the form
  // is quoting right now). «Не визначена» means no tariff covers this period and
  // nobody named an individual amount — a banner that would run for free, which
  // is a decision the owner has to make on purpose, not by forgetting a field.
  const amount = amountOf(source, quote)
  const amountLabel = amount > 0 ? text(quote?.finalLabel) || priceLabel(amount) : ''
  const priceProblem =
    errors.price ||
    (amount > 0
      ? ''
      : 'Вартість не визначена — оберіть строк із прайса «Ціни та знижки» або вкажіть індивідуальну суму.')
  const priceHint = !priceProblem
    ? quote?.hasDiscount
      ? `Базова ${text(quote.baseLabel)}, знижка ${text(quote.discountLabel)}.`
      : text(quote?.source) === 'manual' || text(source.priceSource) === 'manual'
        ? 'Індивідуальна сума — встановлена вручну.'
        : 'Сума взята з прайса «Ціни та знижки».'
    : ''

  // ── The period ─────────────────────────────────────────────────────────
  //
  // Dates that are there must be readable and in the right order, and a period
  // that is already over cannot be published (the site would drop the banner the
  // second it appeared). No dates at all is a DECISION, not a gap — the banner
  // then runs until somebody takes it down, which is how the banners bought
  // through an order have always worked.
  const hasDates = Boolean(text(source.startsAt) || text(source.endsAt))
  const periodProblem = errors.startsAt || errors.endsAt || ''
  const periodHint = periodProblem
    ? ''
    : hasDates
      ? 'До дати початку банер не видно, після завершення він зникає сам.'
      : 'Без дат: показуватиметься, доки його не знімуть.'

  const rows = [
    {
      key: 'title',
      label: CHECK_META.title.label,
      genitive: CHECK_META.title.genitive,
      fields: CHECK_META.title.fields,
      value: text(source.title) || 'не заповнена',
      ok: !errors.title,
      message: errors.title || '',
      hint: '',
    },
    {
      key: 'page',
      label: CHECK_META.page.label,
      genitive: CHECK_META.page.genitive,
      fields: CHECK_META.page.fields,
      value: text(pageText) || gatePageText(source) || 'не обрана',
      ok: !(errors.pageId || errors.pageType),
      message: errors.pageId || errors.pageType || '',
      hint: 'Сторінка сайту, на якій стоятиме смуга.',
    },
    {
      key: 'place',
      label: CHECK_META.place.label,
      genitive: CHECK_META.place.genitive,
      fields: CHECK_META.place.fields,
      value: slot ? [slot.name, text(slot.positionLabel)].filter(Boolean).join(' · ') : 'не обране',
      ok: !errors.slotKey,
      message: errors.slotKey || '',
      // «Зайнято» and «вимкнено» are not refusals: the banner queues behind the
      // strip that stands there, or waits for the place to be switched on.
      hint: errors.slotKey ? '' : warnings.slotKey || '',
    },
    {
      key: 'size',
      label: CHECK_META.size.label,
      genitive: CHECK_META.size.genitive,
      fields: CHECK_META.size.fields,
      value: placeSizeLabel,
      ok: !errors.size,
      message: errors.size || '',
      hint: errors.size
        ? ''
        : warnings.size ||
          (slot && !slotSizeIsSet(slot)
            ? 'Розмір задається у вкладці «Місця розміщення».'
            : 'Розмір успадковано від рекламного місця.'),
    },
    {
      key: 'image',
      label: CHECK_META.image.label,
      genitive: CHECK_META.image.genitive,
      fields: CHECK_META.image.fields,
      value: pictureLabel ? [pictureLabel, pixels].filter(Boolean).join(' · ') : 'не завантажене',
      ok: !imageProblem,
      message: imageProblem,
      hint: imageProblem ? '' : warnings.imageUrl || (fit.level === 'warn' ? fit.message : ''),
    },
    {
      key: 'link',
      label: CHECK_META.link.label,
      genitive: CHECK_META.link.genitive,
      fields: CHECK_META.link.fields,
      value: text(source.href) || 'не вказане',
      ok: !errors.href,
      message: errors.href || '',
      hint: errors.href ? '' : 'Куди перейде відвідувач після натискання.',
    },
    {
      key: 'period',
      label: CHECK_META.period.label,
      genitive: CHECK_META.period.genitive,
      fields: CHECK_META.period.fields,
      value: scheduleLabel(source),
      ok: !periodProblem,
      message: periodProblem,
      hint: periodHint,
    },
    {
      key: 'price',
      label: CHECK_META.price.label,
      genitive: CHECK_META.price.genitive,
      fields: CHECK_META.price.fields,
      value: amountLabel || 'не визначена',
      ok: !priceProblem,
      message: priceProblem,
      hint: priceHint,
      amount,
    },
  ].map((entry) => {
    // Which of the two thresholds this row really stands at, read off the
    // validator in draft mode: a row that blocks a draft is also always red for
    // a publication, so the two lists can never contradict each other.
    const draftProblem = entry.fields.map((field) => draftErrors[field]).find(Boolean) || ''
    return {
      ...entry,
      id: entry.key,
      required: true,
      blocksDraft: Boolean(draftProblem),
      draftMessage: draftProblem,
    }
  })

  const blockers = rows.filter((row) => row.required && !row.ok)
  const missing = blockers.map((row) => row.genitive)
  const draftBlockers = rows.filter((row) => row.blocksDraft)
  const draftMissing = draftBlockers.map((row) => row.genitive)
  const required = rows.filter((row) => row.required).length
  const done = rows.filter((row) => row.required && row.ok).length

  return {
    ok: blockers.length === 0,
    ready: blockers.length === 0,
    validatedAt: new Date(now).toISOString(),
    at: now,
    status: bannerStatus(source, now),
    rows,
    checks: rows,
    blockers,
    missing,
    blockerKeys: blockers.map((row) => row.key),
    required,
    done,
    summary: blockers.length
      ? `До публікації бракує: ${missing.join(', ')}.`
      : 'Усе, що потрібно для публікації, на місці.',
    draftReady: draftBlockers.length === 0,
    draftBlockers,
    draftMissing,
    draftSummary: draftBlockers.length
      ? `Чернетку не зберегти, доки немає: ${draftMissing.join(', ')}.`
      : 'Чернетку можна зберегти — решта полів стане в пригоді для публікації.',
    amount,
    // The raw validator answers travel with the checklist: the form puts each
    // sentence under its own input, and the server returns them in `errors`.
    errors,
    warnings,
  }
}

/**
 * The gate's answer as a refusal — `{ error, errors, checks }` — or null when
 * there is nothing to refuse.
 *
 * The sentence names WHAT is missing (so a bar above the fold is enough) and the
 * `errors` carry the per-field sentences the panel prints under the inputs that
 * caused them. One shape for the form's save and for every lifecycle action.
 */
export function gateRefusal(result) {
  if (!result || result.ok) return null
  return {
    error: `Банер ще не готовий до публікації — ${result.summary}`,
    errors: { ...(result.errors || {}) },
    checks: (result.blockers || []).map((row) => ({
      key: row.key,
      label: row.label,
      message: row.message,
    })),
    readiness: gateSummary(result),
  }
}

/**
 * The readiness a card carries: the verdict, the count and the rows that fail —
 * enough to print «6 з 8» and the two things standing in the way, and nothing
 * that would grow a banner row in a table of fifty.
 */
export function gateSummary(result) {
  if (!result) return null
  return {
    ok: Boolean(result.ok),
    required: result.required,
    done: result.done,
    validatedAt: result.validatedAt,
    summary: result.summary,
    blockers: (result.blockers || []).map((row) => ({
      key: row.key,
      label: row.label,
      message: row.message,
    })),
  }
}

/** True when the record may be published as it stands. */
export const gatePasses = (row, options) => publishGate(row, options).ok

export default publishGate
