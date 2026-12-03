// One question of the FAQ list. The answer opens with a grid-rows transition
// (0fr → 1fr), so the height animates smoothly without measuring the content.
//
// DENSE BY CONTRACT: a row is ~40px and reads as a line of the ledger — a small
// tabular number, one bold question, a chevron. No card shadow, no 18px
// question: the same row is used on the home page teaser and on /faq, so the
// two lists can never drift apart.
export default function FaqItem({ item, open, onToggle, index = 0 }) {
  const panelId = `faq-panel-${item.id}`
  const buttonId = `faq-button-${item.id}`

  return (
    <div
      className={`group overflow-hidden rounded-xl border bg-surface transition-colors duration-200 ${
        open ? 'border-primary/40' : 'border-line hover:border-primary/30'
      }`}
    >
      <h3>
        <button
          id={buttonId}
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:px-3.5"
        >
          <span
            aria-hidden="true"
            className={`mt-px grid h-5 w-5 flex-shrink-0 place-items-center rounded-md text-[10px] font-extrabold tabular-nums transition-colors duration-200 ${
              open ? 'bg-primary text-white' : 'bg-primary/10 text-primary group-hover:bg-primary/15'
            }`}
          >
            {String(index + 1).padStart(2, '0')}
          </span>

          <span className="min-w-0 flex-1 font-sans text-[13px] font-semibold leading-snug text-text sm:text-[13.5px]">
            {item.question}
          </span>

          <span
            aria-hidden="true"
            className={`mt-px grid h-5 w-5 flex-shrink-0 place-items-center rounded-full border transition-all duration-200 ${
              open
                ? 'rotate-180 border-primary bg-primary text-white'
                : 'border-line text-text-muted group-hover:border-primary/40 group-hover:text-primary'
            }`}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </button>
      </h3>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className={`grid transition-all duration-300 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <p className="px-3 pb-2.5 pl-[2.6rem] font-sans text-[12px] leading-relaxed text-text-muted sm:px-3.5 sm:pl-[2.9rem] sm:text-[12.5px]">
            {item.answer}
          </p>
        </div>
      </div>
    </div>
  )
}
