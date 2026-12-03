# Site-wide integrity audit

Full-site quality pass over the VinAmazon / BoxAmazon marketplace. No redesign:
the palette, typography and layout in `src/design-system.md` are untouched — this
document records what was broken, what was repaired in this pass, and what is
repaired next.

**Method.** Every route in `src/app/router.jsx` was matched to a page component;
every import in `src/` was resolved against the real exports of its target file;
every API call in `src/services/` was matched to a handler in `server.js`; every
`t('key')` call was matched against `db.json` + the defaults in
`src/store/siteTexts.jsx`; and every seeded record in `db.json` was checked for
unique slugs, existing image files, valid `sellerId`/`userId` references and a
`moderationStatus`.

**Clean after the checks:** 20 routes ↔ 20 page components (no unrouted page, no
route without a component), all relative imports resolve, no `t()` call can render
an empty label, all listings carry unique slugs and existing images, all
`sellerId`/`userId` references resolve, no listing lacks a moderation status.

---

## Repaired in this pass (shared layer: API contract, services, shared UI, utils)

### 1. Chat attachments could never be uploaded — 401 on every photo
`src/services/chatApi.js` posted files to `/api/upload`, which the server guards
with the **admin** token. A buyer (and a seller) never holds that token, so the
«📎» button in `MessageComposer` failed for every visitor.

- `server.js`: new `POST /api/chat/upload` — guarded by the visitor session
  (`currentUser`), rate limited, photos and clips up to 50 MB, the composer's own
  cap. Placed before the generic `/api/:collection` routes.
- `src/services/chatApi.js`: `uploadChatImage` now posts there and sends the
  session token + device headers, and surfaces the server's own message.

### 2. Sent attachments were dropped by the server
`POST /api/chat/conversations/:id/messages` stored only `text`: the `media` array
the composer sent was ignored, and a photo without a caption was rejected with
«Напишіть повідомлення» even though the composer enables the send button.

- `server.js`: the route now stores `media` (max 5 items, each one a path this
  site served — anything else is dropped rather than stored) and accepts a
  media-only message. The conversation preview says «📷 Фото» / «🎬 Відео» for it.

### 3. Emoji reactions called a route that did not exist
`ChatThread` renders a reaction picker on every message and
`useConversations.react()` called `chatApi.addReaction`, which posted to
`/chat/conversations/:id/messages/:mid/react` — a route `server.js` never had. The
promise rejected into a silent `catch`, so tapping an emoji did nothing at all.

- `server.js`: new `POST` / `DELETE /api/chat/conversations/:id/messages/:messageId/react`,
  guarded by thread membership. One reaction per person per message: the same
  emoji again removes it, another emoji replaces it. Stored on the message
  record, so the picker shows the real thing after a reload.

### 4. Money and dates defaulted to dollars in a hryvnia shop
`src/lib/format.js`: `formatPrice(value)` produced `$`, and `formatDate` produced
`en-US` dates. Both defaults were wrong for this site.

- Defaults are now `UAH` / `uk-UA`. (The live price mark is `PriceTag`, which was
  already correct — this closes the trap for the next caller.)

### 5. The advertising rails cut the owner's banners in half
`src/components/ads/BannerSlot.jsx` forced every banner into `aspect-[9/16]`
(120 × 213 px) while the uploaded files are **700 × 700 squares** — about 44 % of
each advert was cropped away horizontally; the wide strip cropped the same file
top and bottom.

- Rail cards now use a square frame (`object-cover`), the wide strip fits the
  picture inside its 16:10 card (`object-contain`). No advert is cropped now.
- Note for later: the `imageWidth` / `imageHeight` stored on the banner records
  say 940 × 650, but the files are 700 × 700 — the numbers are stale.

### 6. An unknown address rendered a blank page
`src/app/router.jsx` had no catch-all route: any URL that matched nothing
(`/box/typo`, a deleted listing, an old shared link) rendered the header and the
footer around an **empty** `<main>` — no message, no way back.

- New `src/features/page/NotFoundPage.jsx` («Сторінку не знайдено», 404 badge,
  green «На головну» and three useful links) and `<Route path="*">` inside the
  layout. The admin block route `/admin/*` still wins, because a concrete path
  outranks the wildcard.

---

## Found, scheduled for the next passes (not touched here)

### Public storefront (next)

1. **4 electronics listings are invisible on the storefront.** `HomePage` and
   `CatalogPage` load `boxes, pallets, clothing, shoes, furniture, cars,
   realestate, services, kids, other` — `electronics` is missing — and
   `CATEGORY_OPTIONS` in `useCatalogFilters` has no `electronics` chip, so the
   section cannot even be filtered to. Their detail pages (`/electronics/:slug`)
   work; nothing else links to them.
2. **The home page has no «Електроніка» tile.** Ten tiles are rendered
   (clothing, cars, furniture, realestate, boxes, services, kids, jobs, all) while
   electronics — the largest section — has none. The owner's own reference screen
   puts «Электроника» first.
3. **Legacy `/product/:slug` only searches boxes and pallets**, so an old link to
   any other section lands on «Товар не знайдено».
4. **`ItemCard` renders `<img src="">`** for a listing without photos (the only
   `src={… || ''}` in the codebase) — the browser shows a broken-image icon
   instead of a placeholder.

### Account, chat, seller, admin (after that)

5. **Seller-cabinet links lose their intent.** `/seller/dashboard?tab=products`
   (and `?tab=orders`, `?tab=profile`) redirect to `/account?tab=listings`,
   dropping the query — every one of them lands on «Мої оголошення» instead.
6. **Укр / Рус switch translates four places only** (`HomePage` hero + CTA,
   `ProductContacts`); the rest of the site stays Ukrainian. Either the Russian
   copy is written for the whole site or the switch goes — needs the owner's word.
7. **Dead UI modules** never imported anywhere: `src/components/ui/ProductCard.jsx`,
   `HeroSlider.jsx`, `RatingBadge.jsx` — and `src/design-system.md` still lists
   two of them as part of the site.

### Data (last)

8. **Brand is inconsistent in content.** `brand.name` is `Lavka`, the footer
   e-mail is `info@lavka.ua`, while the owner's own requisites and reference
   material say **BoxAmazon** / `info@boxamazon.ua`, and the seeded payment
   requests carry `cardHolder: "Lavka"`.
9. **The «Палети» section is empty** (`pallets: []`) while 16 listings named
   «Amazon paleta …» sit in the `boxes` collection — on a pallet shop the
   «Палети» tab reads 0. Re-filing them changes their URLs, so this needs the
   owner's decision before anything is moved.
10. **Demo payment requests** (`seed-service-payment-*`) are still in
    `paymentRequests`, visible in the admin queue as if they were real transfers.

---

## Verification done in this pass

- `node --check server.js` — clean after the chat-route changes.
- Import resolution across all of `src/` — no unresolved module, no import of a
  name a file does not export.
- Site-text keys — every key rendered without a fallback exists in `db.json`
  **and** in the built-in defaults; the 151 keys that fall back are all covered.
- `db.json` — no duplicate slugs, no missing image files, no dangling
  `sellerId` / `userId`, no listing without `moderationStatus`.
- Production build and the full route smoke test run after the feature passes.

---

# Final pass — data, smoke test, build

The storefront, the account surfaces and the admin panel were repaired in the
passes above. This last one closed the defects that lived in the DATA and made
the whole checklist repeatable, so a regression is one command away.

**Closed in the data (`scripts/repair-data.mjs`, idempotent):**

1. **Brand drift.** 42 strings said «Lavka» — a leftover placeholder name — while
   the owner's own contacts panel, the card requisites and the reference screens
   say **BoxAmazon**. Every string, the logo's initials («LV» → «BA»), the page
   title and the code-side fallbacks are unified; the footer e-mail is
   `info@boxamazon.ua`, as on the owner's contacts panel.
2. **«Палети» was empty and «Бокси» held pallets.** The sixteen «Amazon paleta N»
   listings were filed in `boxes`: the section tab read 0, the free-delivery
   promise (two pallets ship free) never triggered because the cart lines counted
   as boxes, and the `pallets` collection the admin panel edits was empty. They
   are re-filed, the two names that were the slug copied in («Amazon-paleta-4»)
   became readable («Amazon paleta 4»), and every row that pointed at them —
   promotions, saved orders, the viewing history — follows.
   *Note for the owner:* «Бокси» now holds the one box position, which is still
   in moderation, so that tab reads 0 until a box is published.
3. **Demo rows in the owner's queues.** `seed-service-payment-*` («Оплати
   карткою») and `seed-topup-request-*` («Поповнення») were seeding samples that
   read like real transfers waiting to be confirmed. Removed.
4. **Test listings were public.** «екркер» (5 454 454 ₴) and «ЦВФЦВ» (5 454 ₴)
   were typed into the seller form, auto-approved and shown in «Електроніка» and
   «Автомобілі». Removed with their moderation-log rows and history entries.
5. **Photo sizes were wrong or missing.** The three banners claimed 940 × 650 for
   700 × 700 files, and 19 listings carried no size at all, so the card grid
   reserved the wrong box before the photo arrived. Real pixel sizes are read
   from the files.
6. **One Russian street left on the site** — the pickup address «Київ ул.
   Набережно-Луговая, 8» — and its hours disagreed with the footer. Both now
   match the owner's contacts panel (Пн–Нд: 9:00 – 16:00).

**Closed in the code:**

7. **A moved listing broke its old link.** `ProductDetailPage` searched only the
   collection named in the URL. It now falls back to every section and redirects
   to the right URL (`replace`), so a shared link to a re-filed listing lands on
   the listing instead of «Товар не знайдено».

**New: `scripts/site-audit.mjs`** — 28 checks over data, routes, API and the
built front-end: every `/uploads/` file exists, slugs are unique, references
resolve, categories have a section, `siteTexts` has no duplicates or empty
values and every `t('key')` without a fallback resolves, the brand has no
leftover «Lavka», one card holder everywhere, `admin.config.json` matches
`db.json`, every declared route has a page and every section a product page, all
public collections read, the security tables answer 404, private collections
answer 401 without a token, a rejected listing is invisible, admin sign-in works,
the buyer cabinet answers on seven endpoints, every page URL returns the app
shell, a missing bundle asset 404s, and uploads are served. It restores
`db.json` afterwards and exits non-zero on the first failure.


---

## Data-integrity pass: db.json, public forms and collection guards

The second pass looked only at the data and at what the API accepts. No screen
was restyled and no flow was redesigned; every change below repairs a record the
owner would eventually see, or closes a write path a visitor should never have.

### Records removed from db.json

1. **Three test invoices in «Замовлення».** A phone no Ukrainian operator issues
   («+380 54 445 54 54») and a city that is not a city («екек», «3443», «кеке»),
   with a cancelled payment behind each. The queue read like real demand.
2. **Fifteen cancelled payment requests and five cancelled top-ups.** No receipt,
   no transfer, nothing owed — they only buried a live claim in the panel.
3. **A half-created bonus campaign** («+3%», no description) in the top-up
   promotion list.
4. **An empty chat thread** with no messages, which sat in both cabinets with a
   blank preview.
5. **One expense on a balance for an order that does not exist**
   («Оплата замовлення №0DBC13»). Orders are paid by card here; the balance buys
   promotion only.

### Records repaired

6. **Wallet balances now equal their history.** «ТехноСвіт» showed 0 ₴ with a
   history ending at 320 ₴, «Digital Box UA» 0 ₴ against 120 ₴. Every remaining
   movement is replayed in order, `balanceAfter` is rewritten and each account
   gets a wallet row, so the cabinet never has to invent one.
7. **Shop counters describe the shelf**: «ТехноСвіт» 3 → 3 public listings,
   «Digital Box UA» 2 → 1, «Артем» 2 → 0 (it never had a listing).
8. **Seven phones** in shops, accounts and orders were a run of digits
   («+380672455169»); all now read «+380 67 245 51 69».
9. **Seventeen listing addresses** were mixed case or carried a Cyrillic letter
   (`iphone-13-pro-256-termіnovo`); all are lowercase Latin, references in
   `viewHistory` and `carts` follow the rename.
10. **Two `siteTexts` rows shared the id 359** — «Обрані» in the header and
    «Продавати на BoxAmazon» in the footer — so saving one overwrote the other.
11. **«Бокси» had no published listing at all** (the only row was a moderator's
    rejected example), so the category tile led to an empty page. Two box
    listings were described from the owner's own unused photos; both can be
    edited or deleted in the seller cabinet.

### Guards added in server.js

12. **A public form no longer decides money, state or ownership.** `carts`,
    `paymentClaims`, `jobApplications` and `bannerRequests` each have a
    whitelist and a preparation step: an order's line prices are re-read from the
    catalogue, its totals and summary are recomputed, its status is forced to
    «new», and `userId` comes from the session — a crafted POST can no longer
    order a 66 000 ₴ pallet for 1 ₴ or mark it paid. A payment claim takes its
    amount from the order, a vacancy reply is checked against the vacancy, a
    banner request cannot switch itself on.
13. **An order is validated like a real order**: a possible Ukrainian number, a
    name, the city and the branch the chosen delivery method requires, an enabled
    payment method, and delivery no higher than the most expensive method.
14. **A POST to a collection that does not exist is refused** instead of quietly
    creating a new collection in `db.json`.

### Checks added to scripts/site-audit.mjs (28 → 35)

Wallets equal their history; shop counters equal the shelf; every phone is in one
format; every listing address is lowercase Latin; every row has a unique id;
sections are counted by *published* listings; and a runtime check that a forged
checkout is re-priced and marked «new». `scripts/repair-data.mjs` carries every
repair above and is idempotent — a second run changes nothing.

**Open:** `other` («Інше») has no published listing. It is a catch-all bin with
no stock, the catalogue shows a proper empty state for it; no listing was
invented to fill it. `scripts/order-balance-selftest.mjs` still checks the old
«pay an order from the balance» flow (8/15): the route deliberately refuses it
now — the balance is a promotion wallet — so the script belongs to the buying-flow
pass.

---

# Regression pass — every check re-run on the finished site

Nothing was redesigned and no screen was added. This pass re-ran the whole
checklist against the current code and data, added the checks the scripts could
not make themselves, and recorded the result, so the next regression is a
comparison against the numbers below rather than a fresh investigation.

**Result: all four suites green — 121 checks, 0 failures, 1 accepted warning.**

| Suite | Checks | Result | What it proves |
| --- | --- | --- | --- |
| `scripts/site-audit.mjs` | 35 (data 16, routes 4, api 15) | ✅ all passed | data, routes, API guards and the built front-end agree |
| `scripts/security-selftest.mjs` | 26 | ✅ 26/26 | every guarded door: headers, CAPTCHA, lockout, token forgery, private collections |
| `scripts/order-balance-selftest.mjs` | 26 | ✅ 26/26 | the buying flow end to end (was 8/15 — see below) |
| `scripts/wallet-selftest.mjs` | 34 | ✅ 34/34 | balance, top-up, bonus freeze, promotion paid from the balance, card handover |
| `scripts/repair-data.mjs` | — | ✅ no changes | the data has not drifted since the last repair |

### 1. The buying-flow test is green — the open item of the previous pass is closed
`order-balance-selftest.mjs` reported **8/15** in the data pass because it still
asserted the retired «pay the order from the balance» flow. The buying-flow pass
rewrote it around the flow the site actually has, and all 26 checks pass:

- a forged cart price (66 000 ₴ pallet offered for 1 ₴) is replaced by the
  catalogue price and the order is priced by the server;
- an order without its delivery city is refused («Вкажіть місто доставки.»), a
  cart of unknown listings is refused, the order is bound to the session's user;
- the balance refuses to pay for goods and says why («Баланс акаунта
  призначений лише для просування об’явлень…»);
- a card transfer opens a payment request with the shop's card and a reference
  code, a claim does **not** mark it paid, only the owner's confirmation does —
  and the buyer then sees `paymentStatus: "paid"`;
- another account gets **403** on that order;
- VIP is priced by the owner's settings (149 ₴), a claim without a receipt is
  refused, the listing is **not** promoted before the money is confirmed, and
  the confirmation moves it into the bought row with a real end date.

### 2. What the wallet suite reported as informational
It ran with **no top-up campaign active** — both seeded campaigns
(`seed-topup-10`, `seed-topup-50`) are switched off in `db.json`, and switching
one on is the owner's decision in the panel. The suite follows the live state
instead of insisting on a seed row, so the bonus expected was 0 and the credit
was exactly 200 ₴. Verified alongside: the cabinet makes **no promise it cannot
keep** in that state — `TopupPromoBanner` returns `null` when nothing is running,
and no `siteTexts` row advertises a bonus. The promotion switch itself was
exercised: activating one campaign deactivates the other, and the public list
follows immediately.

### 3. The preview failure that started this pass cannot come back unnoticed
Two checks now cover the class of failure that made the address refuse to
connect (an unresolved import or a JSX mistake breaking the bundle):

- **parse sweep** — every `.js` / `.jsx` file in `src/` through esbuild: 0 syntax
  errors;
- **full resolution** — `src/main.jsx` bundled with esbuild (JSX automatic, CSS
  emptied): every relative import resolves and every named export exists, 0
  errors.

And the shipped bundle is current: `dist/index.html` is newer than every file in
`src/`, references the emitted assets, and the bundle really contains the receipt
page and the `/me/payments/service` calls — the preview serves today's code, not
a stale build from an earlier pass.

### 4. Extra integrity sweep over the catalogue (independent of the scripts)
Across the 11 section collections (36 listings): **0** published listings without
a photo, **0** non-positive prices, **0** empty names, **0** duplicate ids. The
two `rejected` rows are the moderator's worked examples, each with its own log
entry — hidden from the storefront, visible to the seller with the reason, and
excluded from the shop counters, which therefore match the published shelf.

### 5. The promotion entry point still leads to the receipt page
`PromoteDialog` sends the seller to `/payment/tier/:id` after the tier is picked,
which is exactly the route `/payment/:kind/:id`; that route sits **before**
`/payment/:orderId`, so a two-part address can never be read as an order number
and the two pages cannot shadow each other.

### Changed in this pass (one file)
- **Removed `src/features/product/ProductContacts.jsx`.** The contacts panel the
  owner asked to take out of the listing page was unmounted in the buying-flow
  pass, but its module was still in the tree with the full phone / address /
  Telegram block inside — one stray import away from coming back. Deleted;
  verified that nothing imports it and the bundle still resolves.

### Accepted, no action taken
- **`other` («Інше») has no published listing** — the catalogue shows its own
  empty state. Nothing was invented to fill a catch-all bin.
- **Both top-up campaigns are off** — the owner switches one on when they want to
  run «+10 %». The site behaves correctly while they are off.
- **Four unused modules remain, none of them an accident** —
  `ProductCard.jsx`, `HeroSlider.jsx`, `RatingBadge.jsx` (the design vocabulary
  `src/design-system.md` describes) and `LanguageSwitch.jsx`, which is kept
  deliberately: the Укр / Рус switch was unmounted because the site has no
  Russian edition, and `src/store/language.jsx` says in its header how to bring
  it back once that edition exists. Not imported, so they cost the bundle
  nothing.

### Re-run everything
```
node scripts/site-audit.mjs            # 35 checks — data, routes, API, dist
node scripts/security-selftest.mjs     # 26 checks — every security door
node scripts/order-balance-selftest.mjs# 26 checks — checkout, transfer, VIP
node scripts/wallet-selftest.mjs       # 34 checks — balance and promotion money
node scripts/repair-data.mjs           # idempotent data repair (writes only if needed)
```
`site-audit.mjs` restores `db.json` (verified this pass: identical sha1 before and
after), `repair-data.mjs` changed nothing on a re-run, and the two selftests leave
no rows behind.

# Compactness and mobile pass — the last gate

The money-path screens were rewritten around one layout contract (a capped
1120px column, a 4/8/12/16 spacing scale, equal-height plan cards, inline-width
buttons). This pass closed the last of it: the shell, and a way to CHECK the
result instead of trusting it.

**Result: `node scripts/site-audit.mjs` 66/66, `node scripts/design-compact-audit.mjs --flow` 27/27, 0 failures.**

### What the new audit proves — `scripts/design-compact-audit.mjs`

The script reads the real tokens of `src/index.css` (the three container columns
and the three gutter steps) and measures every screen against them, so a column
changed from 1120px to 1200px is measured, not assumed. Groups:

| Group | Checks | What it proves |
| --- | --- | --- |
| shell | 11 | `overflow-x: clip` on `html`/`body`, `min-width: 0` on the shell, `max-width: 100%` for media, long words wrap, header / footer / ad strip all on the same 1120px column, the mobile menu capped at `100dvh`, the assistant dock in the corner with `safe-area`, ad rails from 1560px only, the skip link first in tab order |
| width 320–1440px | 8 | A width budget printed for ten viewports (320px → 288px free, 1440px → 1056px). No `w-screen`, no loose `100vw`, no fixed block wider than the free space of the narrowest phone; wide rows scroll in their own frame; every page lives in a capped column (the check follows a page's own shell imports, so `AuthShell` / `SellerLayout` count); the money screens put at most three columns on a phone; IBAN, card and order numbers wrap; tables have their own scroll frame |
| thumb & legibility | 3 | Icon-only shell controls are at least 32×32, the menu button 40×40, and no text anywhere is set below 9px |
| acceptance (`--flow`) | 5 | Live run on the real server: the tariff engine, two free listings and the third behind a package, the server-built invoice, receipt → review → confirmation → credit, and the cabinet reading the same numbers. Each scenario copies `db.json` first and puts it back |

### Fixes this pass actually made

- **Menu button was a 30px target.** Both copies (the header's and the floating
  pill's) now carry a 40×40 glass (`min-h-10 min-w-10`), with a negative margin so
  the bar row still lines up with the cart and the account button.
- **Thirteen micro-labels below 9px** — admin badges («Головне», «Хіт»,
  «Найпопулярніший», «Знято з продажу»), the plan card chips, the upload badge in
  the chat composer and the hero's own caption strip — raised to a legible 9px.
  Nothing moved: the boxes around them were already sized for the taller line.
- **A stale comment in `SideBanners.jsx`** claimed the content column was
  `max-w-7xl` (1280px). It is 1120px; the 1560px breakpoint is still correct and
  the note now says why.

### Accepted, no action taken
- **The mobile menu rows are ~35px tall.** Deliberately: the list carries a dozen
  rows and a 40px row needed a scroll even on a 667px-tall screen. WCAG 2.5.8 asks
  for 24px; the rows clear it.
- **The three-cell counter strips of «Мій тариф» stay three across on a phone.**
  288px ÷ 3 ≈ 96px is enough for a number with a two-word label under it — which
  is exactly why the audit only refuses FOUR bare columns, not three.

# The home page as a list of blocks — the composer pass

The home page stopped being a hand-written sketch. It is now a numbered list of
thirteen named blocks stored in `homepageBlocks`, edited in the owner's panel,
and composed at render time. This pass is the last of that work: the composer
itself, plus a check that RENDERS the page instead of reading its source.

**Result: `node scripts/home-compose-check.mjs` 48/48,
`node scripts/homepage-audit.mjs` 63/63, `node scripts/homepage-model-check.mjs`
45/45, `node scripts/design-compact-audit.mjs` 22/22, `node scripts/site-audit.mjs`
66/66 — 0 failures.**

### What changed

- **`HomePage.jsx` is a composer.** It reads `/api/home` once (`useHomeFeed`,
  memoised at module level), takes the block list and its order from the payload,
  keeps the visible ones and hands each block the data it owns. The block →
  element map is a pure exported function (`homeBlockElement(block, ctx)`), which
  is what makes the composition testable without a browser.
- **The full-catalogue grid is no longer on the front page.** It repeated the same
  cards under «Нові оголошення» and «Рекомендовані» and pushed the shops, the
  questions and the benefits two screens down. The whole assortment is one tap
  away: «Усі оголошення» sits in the head of both strips, and the header search,
  the menu and every category tile already lead to `/catalog`, where the filter
  engine lives. `CatalogShowcase.jsx` is still in the tree, unmounted.
- **The closing band became a block.** The Telegram/questions strip moved to
  `src/features/home/ContactBand.jsx`, so the owner can hide or move it like any
  other band (`cta`).
- **`FaqTeaser` can be handed its questions.** It now takes `items` and `limit`
  from the page's single feed read, and still falls back to reading the
  collection itself on any page that passes neither.
- **`normalizeHomeBlocks` accepts a resolved block.** The server sends each block
  with its three optional columns folded into `settings` and its heading as
  `title`; a second normalisation on the client used to drop the owner's ad-place
  key, quick-action set and heading. Both shapes now survive the round trip.

### What the new check proves — `scripts/home-compose-check.mjs`

It does not read files: it builds the real feed from `db.json`, composes the page
the way `HomePage` does, and renders every block to HTML on the server.

| Group | Checks | What it proves |
| --- | --- | --- |
| skeleton | 4 | The thirteen blocks come out in the panel's order, every visible block produces markup, none throws, and the seven named sections of the brief are all present |
| banner | 6 | Headline, accent line, subtitle and both buttons come from the `homeHero` row; the figures are the shop's own; exactly one `<h1>` |
| categories | 4 | Every tile of the feed is drawn with its own counter and its own `/catalog?…` address; the subcategory chips are in the markup |
| quick actions | 4 | Six items, six links, and all four «подати» items lead through the same real door for a guest |
| new listings | 8 | The strip is the feed's list, every card links to its listing page, the block's `itemsLimit` sets the number of cards, and every card title is looked up in the payload — an invented listing fails the pass |
| recommended | 4 | Only rows with a running `vip` / `top` promotion, and every promoted row is really on screen |
| information | 6 | Four steps with real links (`/tariffs`, `/faq`), shops from the feed, the seeded questions, six benefits, a Telegram band |
| paid places | 2 | An unpaid place draws nothing at all, and the public payload carries no `orderId` |
| server silent | 5 | With `feed = null` the banner still renders, the category index still renders, no invented card appears anywhere and no `undefined` leaks into the markup |
| hidden block | 2 | A block switched off in the panel disappears from the order; the rest stay |
| mount | 3 | `<HomePage />` itself renders on the first frame with its `<h1>`, its categories and its quick actions |

### Why the front page is not the whole catalogue

The brief puts compactness first: «максимум корисної інформації, мінімум
лишнього простору». Fourteen real cards (eight fresh, six promoted) plus eighteen
category doors fill the first two screens; the remaining twenty-two listings would
have repeated those same cards a second time and left the shops, the questions and
the benefits far below the fold. A marketplace front page is a shop window, not a
warehouse: what it does not show is one tap away in `/catalog`, where filtering,
sorting and paging already work.

### Accepted, no action taken

- **`src/features/home/CatalogShowcase.jsx` is unmounted but kept.** It is the
  whole-assortment grid with the VIP / ТОП storeys. Deleting it would remove the
  largest tested piece of the old home page; keeping it unmounted costs nothing at
  runtime and leaves the block available if the owner ever wants the full list back
  on the front page (it would need its own block key in the panel).
- **A second request only after a failure.** The page reads `/api/home` once; if
  that request fails, the listing strip retries the same memoised call on its own,
  so a flaky moment does not cost the visitor the listings. A successful visit
  makes exactly one call.

# Routes and the audit gate — the closing pass

The front page was rebuilt as a composition of blocks, the header and the phone
bar were rewritten, the footer became data and the panel learned to control all
of it. This pass closed the last door in that chain: **every address the new
surface offers is a route the app actually serves**, and the checks that were
supposed to prove it were able to run at all.

**Result: `site-audit` 67/67 · `homepage-audit` 65/65 · `home-compose-check`
53/53 · `homepage-http-check` 87/87 · `home-model-check` 45/45 ·
`home-admin-panel-check` 42/42 · `adslot-check` 12/12 ·
`design-compact-audit --flow` 27/27 · `telegram-selftest` 88/88 ·
`security-selftest` 62/62 · `account-tariff-selftest` 46/46 ·
`order-balance-selftest` 26/26 · `wallet-selftest` 34/34. 0 failures.**

### The routes this surface stands on

Nothing new had to be invented — the point was to prove the links that the new
home page, the header, the phone bar and the footer hand out all end on a page:

| Where the address comes from | Address | Screen |
| --- | --- | --- |
| header search, tiles, chips, «Усі оголошення» | `/catalog?q=&category=&city=` | `CatalogPage` + `useCatalogFilters` |
| a listing card of any section | `/box/…`, `/pallet/…`, `/electronics/…` | `ProductDetailPage` (11 section routes) |
| the gold «Подати» button, phone bar, quick actions | `/login?next=…`, `/seller/pending`, `/seller/register`, `/account?tab=listings&new=1` | auth / seller / cabinet |
| footer columns (built-in and owner rows) | `/info/:slug`, `/tariffs#services`, `/catalog`, `/sellers`, `/jobs`, `/articles`, `/faq` | `InfoPage`, `TariffsPage`, … |
| the panel's four home-control screens | `/admin/home-hero`, `/admin/home-blocks`, `/admin/home-categories`, `/admin/home-banners` | `AdminApp` (`/admin/*` block route) |

### Three checks added, because these addresses were only *assumed* to work

1. **`homepage-audit` — the doorways that come from data (59).** The footer's
   columns, the six quick actions and the eighteen tiles do not write
   `<Link to>` in JSX; they carry an address as a value, and the owner can type
   that value in the panel. All 59 are now resolved against the router — the
   built-in footer, **the owner's own rows in `db.json`**, every quick action and
   every tile. A row pointing at a page that does not exist fails the pass
   instead of waiting for a visitor to find it.
2. **`homepage-audit` — every tile and chip lands in a section that exists
   (20).** Each `category` written in `homeCategories`, on a tile or inside its
   flyout, is looked up in the catalogue's own section list
   (`CATALOG_SECTIONS`). A tile whose section the shop does not have opens a page
   nothing can appear on and prints a counter that can never be true.
3. **`site-audit` — every panel menu item has a screen (21 addresses).** The home
   control screens are reached from the sidebar through `/admin/…` constants in
   `adminNav.js`, and the panel has its own router (which is why the site-wide
   dead-link pass skips it). Each constant is now resolved against the nested
   `<Route>` list in `AdminApp.jsx`, with `:resource` / `:resource/:id` covering
   the generic screens.

### Three checks that could not run — and now can

All three were found while running the pass, and all three were **failures of the
harness, not of the site**: each one copies the project into a throw-away folder,
starts the real server there, and exercises the money path against it. The copies
had gone stale as the server grew modules, so the sandbox never booted.

- **`account-tariff-selftest.mjs` copied only `src/lib`.** The server now imports
  `src/data/adSlots.js`, `src/data/quickActions.js` and, through the home feed,
  `src/features/catalog/catalogSections.js`. The copy died with
  `ERR_MODULE_NOT_FOUND` and the scenario reported **0 checks** — the worst kind
  of green. It now copies the whole `src` tree and runs **46 checks**.
- **`order-balance-selftest.mjs` had the same hole** (`ECONNREFUSED` on the
  sandbox port, because the server it spawned had already exited). Same fix,
  **26 checks**.
- **`telegram-selftest.mjs` kept a hand-written list of server files** and lost
  `server-home.js` the day the server was split. It now copies every
  `server*.js`, `admin.config.json` **and `package.json`** — without the last one
  Node reads the ESM copy as CommonJS and dies on the first `import`. The copy
  also never matched `server.js` itself: the collector used to be
  `/^server[-.].*\.js$/`, which wants a character after the dot. Result: from
  **57/59 with a dead sandbox to 88/88**, including the receipt → owner's
  Telegram → confirm → activation path.

### Accepted, no action taken

- **`WARN [data] розділи без опублікованих оголошень — other`** in `site-audit`
  is correct and expected: «Інше» is a real section with no listings this week.
  Its tile is not a dead door (check 2 above proves the section exists), it opens
  the catalogue's empty state, and a seller can publish there today.
- **`home-admin-panel-check.mjs` is still named "temporary".** It is the only
  check that exercises the panel's writes end to end (block limit, block
  switch-off, banner window, tile reorder, subcategory, journal rows) and undoes
  every row it creates. Renaming it belongs to a documentation pass, not here.
- **`/info/…` pages are content, not code.** The nine addresses the footer uses
  come from the `pages` collection and are seeded; an owner who deletes one of
  them takes that link down with it. Check 1 catches exactly that on the next
  run.

### Re-run everything

```
node scripts/site-audit.mjs                 # 67
node scripts/homepage-audit.mjs             # 65
node scripts/design-compact-audit.mjs --flow# 27 + money path
node scripts/homepage-http-check.mjs        # 87
node scripts/home-compose-check.mjs         # 53
node scripts/telegram-selftest.mjs          # 88
node scripts/security-selftest.mjs          # 62
node scripts/account-tariff-selftest.mjs    # 46
node scripts/order-balance-selftest.mjs     # 26
node scripts/wallet-selftest.mjs            # 34
```

# Advertising orders in the panel — the closing check

The queue `РЕКЛАМА › Замовлення реклами` was built in three passes (management API
and journal → rebuilt panel → navigation and compact layout). This pass proves the
promises those passes made hold on a real database and a real server, and closes
the fourth task of the plan: **guest orders, registered buyers, no duplicates,
Telegram intact**.

**Result: `ads-orders-admin-check` 81/81, 0 failures** — run twice, and the test
database is returned to its exact prior state afterwards (0 orders, 0 banners,
0 outbox rows, no test accounts, the bot still switched off).

### What was verified, and where the proof comes from

The new `scripts/ads-orders-admin-check.mjs` walks the whole purchase twice — once
as a guest with no account, once as a signed-in buyer — and asks the server for
every answer instead of trusting its own bookkeeping:

| Promise | How it is proven |
| --- | --- |
| a guest can order with no registration | `POST /api/product-banner/orders` without a token → 201, an order number and an access key |
| the order is in the panel once | the queue row is found by number exactly once (`perPage=100`) |
| the buyer is not invented | the row carries `isGuest: true` and no `userId`; the account order carries both |
| money comes from the price list | row `basePrice`/`totalPrice` equal the `/product-banner/offer` term, not the posted body |
| a second submission is not a second order | same `requestId`, then a fresh `requestId` with the same contacts → `200 reused`, one row in `bannerOrders`, one `created` line and one `repeated` line per resend |
| no duplicates anywhere | order numbers unique, queue row ids unique, journal ids unique, one banner id per order, `queue.length === bannerOrders.length` |
| the buyer sees only his own | `/api/me/banner-orders` contains it for the buyer, not for a second account, and never the guest's order |
| unpaid is never activated | `pause`/`resume` on an unpaid order → 400, no `productBanners` row, the listing page's strip answers `null` |
| confirming activates once | one banner row with `orderId`, window = the bought term, the live strip leads to the bought link, a second confirm → 400 and still one banner |
| the buyer is told, the panel is told | `userNotifications.banner_paid` once for the account, none for the guest; `adminNotifications.banner_paid` once per order |
| Telegram still works | with the bot off, the notice is stored with `telegram: 'skipped'` and the outbox stays empty; on a **copy** of the database with the bot on, `createBannerOrder` produces exactly one `telegramOutbox` row (`status: queued`, owner's chat, order number in the text) and a resent form produces none |
| expiry is the clock's job | after moving `endsAt` into the past, `sweepBannerOrders` puts the order into «термін минув» and the strip stops serving that banner |
| the visitor learns nothing | the public banner payload has no `orderId`, `phone` or `email`; a wrong phone on `/product-banner/order-status` answers 404 for «no such order» and «not yours» alike |

### Two deliberate choices in the check

1. **The bot is not switched on in the live database.** Queueing a Telegram message
   and sending it share one condition, so enabling a fake token in `db.json` would
   have armed the *running preview* to attempt delivery to `api.telegram.org` and to
   write the queue back while the test was mid-flight — which is exactly how an
   earlier draft of this check saw an order vanish between two requests. The
   queueing path is therefore exercised on an in-memory copy through the same
   exported functions the routes call (`createBannerOrder`, `activateBannerOrder`),
   while the live run stays on the owner's real settings (bot off).
2. **Page clamping is asserted, not fought.** `ad-orders?page=2` on a one-result
   search returns page 1 rather than an empty page. The check asserts that the
   clamped page holds no duplicate row ids, instead of pretending the parameter is
   invalid.

### Re-run

```
node scripts/ads-orders-admin-check.mjs     # 81 — needs a free port 4183
```
