// ── ПОЛЕ ТЕЛЕФОНУ З НЕЗМІННИМ ПРЕФІКСОМ +380 ─────────────────────────────
//
// Одне поле для всіх форм, де покупець лишає телефон. Код країни стоїть окремим
// підписом у рамці поля, а не в тексті, який можна стерти: тому номер не буває
// «380…» без плюса, «067…» з нулем попереду або «+38 0…» — покупець вводить
// рівно девʼять цифр, і саме вони потрапляють у замовлення.
//
// ЩО РОБИТЬ КОМПОНЕНТ
//   • тримає «+380» на місці — його немає в тексті поля, тому Backspace його не
//     видаляє, а клік по ньому ставить курсор у цифри;
//   • пропускає лише цифри й сам розставляє пробіли: «67 123 45 67»;
//   • приймає вставку цілого номера («+380 (67) 123-45-67») і лишає з нього
//     девʼять цифр;
//   • віддає нагору номер у тому вигляді, у якому його зберігають —
//     «+380 67 123 45 67» (або '', коли не введено нічого);
//   • показує стан помилки тією ж рамкою й підсвіткою, що й решта полів сайту.
//
// НІЧОГО НЕ ВИРІШУЄ САМ. Чи повний номер, вирішує src/lib/contactForm.js — і
// форма, і сервер питають саме його, тому екран не може вважати номер повним,
// коли сервер його відхилить.

import { phoneEntry, phoneFromInput, phoneDigitsLeft, phoneComplete } from '../../lib/contactForm.js'

const TONES = {
  // Світла форма сайту (рекламне замовлення, оформлення покупки).
  site: {
    frame: 'border-line bg-bg/60 focus-within:border-primary focus-within:bg-surface focus-within:ring-2 focus-within:ring-primary/15',
    invalid: 'border-accent/60 focus-within:border-accent focus-within:ring-accent/15',
    prefix: 'text-text-muted',
    input: 'text-text placeholder:text-text-muted/60',
  },
  // Тёмна панель адміністратора.
  panel: {
    frame: 'border-line bg-bg focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
    invalid: 'border-danger/60 focus-within:border-danger focus-within:ring-danger/20',
    prefix: 'text-text-muted',
    input: 'text-text placeholder:text-text-muted/60',
  },
}

export default function PhoneField({
  id,
  value = '',
  onChange,
  error = '',
  hint = '',
  disabled = false,
  required = false,
  tone = 'site',
  autoComplete = 'tel',
  placeholder = '67 123 45 67',
  label = 'Номер телефону',
  describedBy = '',
  className = '',
}) {
  const skin = TONES[tone] || TONES.site
  const digitsLeft = phoneDigitsLeft(value)
  const complete = phoneComplete(value)

  function handleChange(event) {
    // Усе, що прийшло (набране, вставлене, автозаповнене), стає номером у
    // єдиному вигляді — і саме його отримує форма.
    onChange?.(phoneFromInput(event.target.value))
  }

  return (
    <div className={className}>
      <div
        className={`flex items-stretch overflow-hidden rounded-lg border transition-colors ${
          error ? skin.invalid : skin.frame
        } ${disabled ? 'opacity-60' : ''}`}
      >
        {/* Код країни — підпис, а не текст поля: стерти його неможливо. */}
        <span
          aria-hidden="true"
          className={`grid shrink-0 select-none place-items-center border-r border-line/80 px-2.5 font-sans text-[14px] font-semibold tabular-nums tracking-[0.02em] ${skin.prefix}`}
        >
          +380
        </span>
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete={autoComplete}
          required={required}
          disabled={disabled}
          value={phoneEntry(value)}
          onChange={handleChange}
          placeholder={placeholder}
          aria-label={label ? `${label} після коду +380` : undefined}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy || undefined}
          maxLength={11}
          className={`min-w-0 flex-1 bg-transparent px-2.5 py-2 font-sans text-[14px] tabular-nums tracking-[0.02em] outline-none ${skin.input}`}
        />
        {/* Лічильник цифр: покупець бачить, скільки бракує, не читаючи підказку. */}
        {complete || digitsLeft < 9 ? (
          <span
            aria-hidden="true"
            className={`grid shrink-0 place-items-center pr-2.5 font-sans text-[10.5px] font-bold tabular-nums ${
              complete ? 'text-buy' : 'text-text-muted/70'
            }`}
          >
            {complete ? '✓' : `${digitsLeft}`}
          </span>
        ) : null}
      </div>
      {error ? null : hint ? (
        <p id={describedBy || undefined} className="mt-1 font-sans text-[11px] leading-snug text-text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
