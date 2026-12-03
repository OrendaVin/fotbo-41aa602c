// Shared vocabulary of the «Робота та вакансії» section.
// One place for the employment types, the salary wording and the moderation
// rule, so the list, the card and the vacancy page can never disagree.

export const EMPLOYMENT_TYPES = [
  { value: 'full-time', label: 'Повна зайнятість', short: 'Повна зайнятість' },
  { value: 'part-time', label: 'Неповна зайнятість', short: 'Неповна зайнятість' },
  { value: 'contract', label: 'За договором', short: 'За договором' },
  { value: 'remote', label: 'Віддалено', short: 'Віддалено' },
  { value: 'internship', label: 'Стажування', short: 'Стажування' },
]

const PERIOD_LABELS = {
  month: 'міс.',
  hour: 'год',
  shift: 'зміну',
  project: 'проєкт',
}

const numberFormat = new Intl.NumberFormat('uk-UA')

export const employmentLabel = (value) =>
  EMPLOYMENT_TYPES.find((type) => type.value === value)?.label || ''

/** «25 000 – 32 000 ₴ / міс.», «від 30 000 ₴ / міс.», «Оплата за домовленістю». */
export function formatSalary(job) {
  const from = Number(job?.salaryFrom) || 0
  const to = Number(job?.salaryTo) || 0
  const period = PERIOD_LABELS[job?.salaryPeriod] || ''

  let base = ''
  if (from && to && from !== to) base = `${numberFormat.format(from)} – ${numberFormat.format(to)} ₴`
  else if (from) base = `від ${numberFormat.format(from)} ₴`
  else if (to) base = `до ${numberFormat.format(to)} ₴`
  else return 'Оплата за домовленістю'

  if (!period) return base
  if (job.salaryPeriod === 'project') return `${base} за проєкт`
  return `${base} / ${period}`
}

/** The number a «зарплата» sort can use — the lower bound of the range. */
export const salaryValue = (job) => Number(job?.salaryFrom) || Number(job?.salaryTo) || 0

/** Only a published vacancy reaches the storefront (the server enforces it too). */
export const isPublished = (job) =>
  !job?.moderationStatus || job.moderationStatus === 'approved'

/** «Київ» / «Київ · віддалено» — the place line of a card. */
export function placeLabel(job) {
  const parts = [job?.city, job?.region && job.region !== job.city ? job.region : ''].filter(Boolean)
  const place = parts.join(', ')
  if (job?.remote && job?.employmentType !== 'remote') return place ? `${place} · віддалено` : 'Віддалено'
  if (job?.employmentType === 'remote') return place ? `${place} · віддалено` : 'Віддалено'
  return place || 'Україна'
}

/** Two letters for the company monogram: «Market Group» → «MG». */
export function companyInitials(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}
