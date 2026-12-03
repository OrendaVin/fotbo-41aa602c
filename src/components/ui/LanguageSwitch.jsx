import { useLanguage } from '../../store/language.jsx'

// Укр / Рус — the language switch that used to sit in the header.
//
// NOT MOUNTED: it is kept only for the day the site has Russian copy for every
// screen. Today it would translate the home hero and nothing else, so it was
// taken out of the header (see the reasoning in src/store/language.jsx).
//
// Two segments in one pill: the active language is filled, the other one is a
// quiet label. It sat in the top strip next to the countries line, so it was
// reachable on every page without crowding the main navigation row.
export default function LanguageSwitch({ className = '' }) {
  const { lang, setLang } = useLanguage()

  const options = [
    { code: 'uk', label: 'Укр', title: 'Українська мова' },
    { code: 'ru', label: 'Рус', title: 'Русский язык' },
  ]

  return (
    <div
      role="group"
      aria-label="Мова сайту / Язык сайта"
      className={`inline-flex items-center rounded-full border border-white/15 bg-white/5 p-0.5 ${className}`}
    >
      {options.map((option) => {
        const active = lang === option.code
        return (
          <button
            key={option.code}
            type="button"
            onClick={() => setLang(option.code)}
            aria-pressed={active}
            title={option.title}
            className={`rounded-full px-2.5 py-1 font-sans text-[11px] font-bold uppercase tracking-[0.08em] transition-all duration-200 ${
              active
                ? 'bg-brass-light text-dark shadow-sm shadow-black/30'
                : 'text-white/60 hover:text-white'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
