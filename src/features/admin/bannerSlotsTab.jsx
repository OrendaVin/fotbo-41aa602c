// «МІСЦЯ РОЗМІЩЕННЯ» — the second tab of «Банерна реклама», composed of the
// three answers an owner needs before selling a strip of the site:
//
//   1. СТОРІНКИ САЙТУ   which public pages this site has, their type, address
//                       and whether advertising may stand there
//                       (bannerSlots/PageInventoryPanel.jsx);
//   2. КАТЕГОРІЇ        the real catalog tree — categories, their subcategories,
//                       the address each one opens
//                       (bannerSlots/CategoryInventoryPanel.jsx);
//   3. РЕКЛАМНІ МІСЦЯ   the places a banner can really be bought into — the
//                       canonical registry overlaid by the owner's rows, with
//                       «Переглянути», «Редагувати» and the on/off switch
//                       (bannerSlots/SlotsPanel.jsx).
//
// ONE READ FOR ALL THREE. They answer one question («де може стояти банер?»), so
// the tab reads the inventory ONCE (useBannerInventory) and hands the same
// object to every band — switching between the first two lists is instant and
// never fires a second request, and a place saved in the third band reloads the
// same read instead of opening a second one. The switch itself is a pair of
// chips, not a second sidebar: the tab rail above already tells the owner where
// they are.
//
// NOTHING IS INVENTED AND NOTHING IS DUPLICATED. Pages come from the Router's
// own route registry, categories from db.json through the server, places from
// the `adSlots` collection. Every address printed here is an address the site
// really opens, and a page added tomorrow appears by itself.
//
// THE PLACE TABLE IS THE ONE THAT WRITES. Renaming a place, rewording where it
// sits, reordering it, switching a device, setting its banner size or closing it
// for sale goes through PATCH /api/adSlots — the same public collection the
// storefront reads, so a change is visible on the site immediately and nothing is
// deleted: a closed place keeps its row, its settings and the history of the
// banners sold there. THE SIZE IS THE OWNER'S, THE COLUMN IS THE PAGE'S: the
// editor sets the creative's width and height and the display cap of each screen
// (computer, tablet, phone), while the ceiling stays the column the layout
// really reserves — so a picture can be made narrower, never laid over the goods
// beside it. The same numbers are checked by the server with the same function
// (src/lib/bannerSize.js), and the editor shows the result on all three screens
// before saving.
//
// «Додати рекламне місце» is interface only and says so honestly when pressed —
// a place appears after the page's layout reserves a strip for it, never because
// a button created a row the site could not draw. Existing places, banners,
// requests, orders and payments are untouched; VIP/ТОП promotion is a different
// system and is not read here at all.

import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { categoriesCountLabel } from '../../lib/bannerInventory.js'
import { pagesCountLabel } from '../../lib/sitePages.js'
import { AdminIcon, ICONS } from './adminNav.js'
import { bannerAdsPath } from './bannerAdsNav.js'
import useBannerInventory from './bannerSlots/useBannerInventory.js'
import PageInventoryPanel from './bannerSlots/PageInventoryPanel.jsx'
import CategoryInventoryPanel from './bannerSlots/CategoryInventoryPanel.jsx'
import SlotsPanel from './bannerSlots/SlotsPanel.jsx'

const CHIP =
  'inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-[3px] text-[10.5px] font-bold transition'

const CHIP_ON = 'border-gold/60 bg-gold/15 text-gold'
const CHIP_OFF =
  'border-line-dark bg-graphite/60 text-pewter hover:border-gold/40 hover:text-champagne'

// Row controls are not navigation, so they are not in the shared icon set.
const CARET = ['M9 6l6 6-6 6']

/** The two lists inside the tab. The first one is what it opens on. */
const VIEWS = [
  {
    id: 'pages',
    label: 'Сторінки сайту',
    hint: 'Усі публічні сторінки: назва, тип, адреса, доступність для реклами',
  },
  {
    id: 'categories',
    label: 'Категорії',
    hint: 'Категорії та підкатегорії каталогу з адресами сторінок',
  },
]

export default function BannerSlotsTab() {
  const [view, setView] = useState(VIEWS[0].id)
  const [addHint, setAddHint] = useState(false)

  // ONE read for every band: switching the sub-view never refetches.
  const inventory = useBannerInventory()
  const summary = inventory.summary || {}
  const categoriesPending = inventory.status === 'loading'

  const counts = {
    pages: summary.pages || 0,
    categories: summary.categories || 0,
  }
  const countText = (id) => (id === 'categories' && categoriesPending ? '…' : counts[id] ?? 0)

  return (
    <div className="min-w-0 space-y-2.5">
      {/* ── The tab's head: eyebrow, one title, one sentence, one action ─── */}
      <header className="relative overflow-hidden rounded-xl border border-line-dark bg-gradient-to-br from-graphite via-graphite/60 to-dark px-3.5 py-3 pl-4 text-white sm:px-4 sm:pl-5">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold via-primary to-brass-deep"
        />
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold">
              Рекламні позиції сайту
            </p>
            <h2 className="mt-0.5 font-serif text-lg font-extrabold tracking-tight text-white sm:text-xl">
              Місця розміщення
            </h2>
            <p className="mt-0.5 max-w-2xl text-[11.5px] leading-snug text-pewter">
              Управління рекламними позиціями на сторінках MARKET.COM.UA: усі публічні сторінки,
              категорії каталогу та місця, які вже продаються.
            </p>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[10.5px] text-pewter">
              <span className="inline-flex items-baseline gap-1">
                <span className="text-xs font-extrabold tabular-nums text-gold">
                  {counts.pages}
                </span>
                {pagesCountLabel(counts.pages)}
              </span>
              <span className="inline-flex items-baseline gap-1">
                <span className="text-xs font-extrabold tabular-nums text-champagne">
                  {categoriesPending ? '…' : counts.categories}
                </span>
                {categoriesCountLabel(counts.categories)}
              </span>
              <span className="inline-flex items-baseline gap-1">
                <span className="text-xs font-extrabold tabular-nums text-white">
                  {summary.pagesForAds || 0}
                </span>
                сторінок для реклами
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAddHint((prev) => !prev)}
            aria-expanded={addHint}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-b from-gold to-primary px-2.5 py-1.5 text-[11.5px] font-bold text-dark shadow-sm shadow-dark/40 transition hover:brightness-110 active:scale-[.98]"
          >
            <span aria-hidden="true" className="text-sm leading-none">
              +
            </span>
            Додати рекламне місце
          </button>
        </div>

        {addHint ? (
          <div className="mt-2.5 rounded-lg border border-gold/25 bg-gold/5 px-2.5 py-2">
            <div className="flex items-start justify-between gap-2">
              <p className="text-[11px] leading-relaxed text-champagne">
                Позиція з’являється після того, як сторінка зарезервує для неї смугу — спершу
                розмітка на сторінці, потім позиція тут. Нижче вже є місця, які продаються: їх можна
                переглянути, перейменувати, переописати, увімкнути або вимкнути.
              </p>
              <button
                type="button"
                onClick={() => setAddHint(false)}
                className="shrink-0 rounded border border-line-dark px-1.5 py-0.5 text-[10px] font-bold text-pewter transition hover:border-gold/40 hover:text-gold"
              >
                Закрити
              </button>
            </div>
            <NavLink
              to={bannerAdsPath('banners', 'home')}
              className="mt-1.5 inline-block text-[11px] font-bold text-gold transition hover:underline"
            >
              Керувати банерами →
            </NavLink>
          </div>
        ) : null}

        {/* ── The switch between the two lists — chips, not a second menu ── */}
        <div
          className="mt-2 flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Що показати у вкладці"
        >
          {VIEWS.map((option) => {
            const active = option.id === view
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setView(option.id)}
                aria-pressed={active}
                title={option.hint}
                className={`${CHIP} px-2.5 py-1 ${active ? CHIP_ON : CHIP_OFF}`}
              >
                {option.id === 'categories' ? (
                  <AdminIcon paths={ICONS.category} className="h-3 w-3 shrink-0 opacity-70" />
                ) : (
                  <AdminIcon paths={ICONS.pages} className="h-3 w-3 shrink-0 opacity-70" />
                )}
                {option.label}
                <span className={`tabular-nums ${active ? 'text-gold' : 'text-pewter/80'}`}>
                  {countText(option.id)}
                </span>
              </button>
            )
          })}
          <span className="ml-auto inline-flex items-center gap-1 text-[10px] text-pewter">
            <AdminIcon paths={CARET} className="h-2.5 w-2.5 rotate-90 text-gold" />
            {view === 'pages'
              ? 'тип, адреса й доступність кожної сторінки'
              : 'розкрийте категорію, щоб побачити підкатегорії'}
          </span>
        </div>
      </header>

      {/* ── The list itself: pages, or the catalog tree ──────────────────── */}
      {view === 'pages' ? (
        <PageInventoryPanel inventory={inventory} />
      ) : (
        <CategoryInventoryPanel inventory={inventory} />
      )}

      {/* ── The places that are already sold — the tab's working table ───── */}
      <SlotsPanel inventory={inventory} />
    </div>
  )
}
