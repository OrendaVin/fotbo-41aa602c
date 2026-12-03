import { PageColumn } from '../../components/layout/PageShell.jsx'

// The closing band of the page: «не знаєте, що обрати?»
//
// A paper card with one brass rule down its left edge — the same hairline
// language as the rest of the page, loud enough to stop the scroll without
// shouting. One button goes back up to the ladder, the other leaves for
// Telegram: the two things a hesitating seller actually needs.
//
// It sits in the same 1240px column as everything above, and the two buttons
// keep their own width on a desktop (`w-auto`) instead of stretching across the
// card — a wide screen must not turn two links into two banners.

export default function BuyCtaBar({ telegramUrl = 'https://t.me/Box_Pallet', onChoose }) {
  return (
    <section className="border-t border-line bg-surface">
      <PageColumn className="pb-8 pt-5 sm:pb-10 sm:pt-6">
        <div className="relative overflow-hidden rounded-xl border border-line bg-bg p-4 shadow-sm shadow-primary/5 sm:p-5">
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-primary" />
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
            <div className="max-w-xl">
              <p className="font-sans text-[9.5px] font-bold uppercase tracking-[0.2em] text-primary">
                Допомога з вибором
              </p>
              <h2 className="mt-1 font-serif text-lg font-extrabold leading-tight text-text sm:text-xl">
                Не знаєте, який пакет потрібен?
              </h2>
              <p className="mt-1 font-sans text-[11.5px] leading-relaxed text-text-muted">
                Напишіть, скільки товарів плануєте тримати на сайті, — підкажемо пакет і не
                продамо зайвого. Або почніть із безкоштовних об’явлень і переходьте на пакет пізніше.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
              <button
                type="button"
                onClick={onChoose}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 font-sans text-[12px] font-bold text-white shadow-sm shadow-primary/20 transition-all duration-200 hover:brightness-110 active:scale-[0.98] sm:w-auto"
              >
                Обрати пакет
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 19V5" />
                  <path d="M5 12l7-7 7 7" />
                </svg>
              </button>
              <a
                href={telegramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 py-2 font-sans text-[12px] font-bold text-text transition-all duration-200 hover:border-primary/45 hover:text-primary active:scale-[0.98] sm:w-auto"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M21.9 4.3l-3 14.2c-.2 1-.8 1.3-1.7.8l-4.6-3.4-2.2 2.1c-.2.2-.4.4-.9.4l.3-4.7 8.6-7.8c.4-.3-.1-.5-.6-.2L7.2 13.3l-4.5-1.4c-1-.3-1-1 .2-1.5l17.6-6.8c.8-.3 1.5.2 1.4 1.7z" />
                </svg>
                Написати в Telegram
              </a>
            </div>
          </div>
        </div>
      </PageColumn>
    </section>
  )
}
