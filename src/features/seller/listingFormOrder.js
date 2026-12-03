// The order of the listing composer — as DATA, not as markup.
//
// The form is one continuous sheet: no per-field cards, no steps to click
// through. What keeps it readable is the order of the blocks and their printed
// numbers («01», «02»…), so the sequence lives here in one array instead of
// being scattered between headings, the progress bar and the scroll map.
//
// Three consumers read this file:
//
//   1. the form itself (`SellerProductForm.jsx` → `<FormBlock block={…}>`);
//   2. the scroll map — an error under «Ціна» must scroll to block 04, and the
//      4-step progress bar must scroll to its own step (see
//      `scrollTargetForStep`, which translates a completion step to a block);
//   3. the completion checklist (`src/lib/listingValidation.js`), whose step
//      keys are named in `step` below — a step key that names no block is a
//      dead tick, so the two lists are kept side by side on purpose.
//
// Nothing here touches React or the API: it is a table of labels.

/**
 * `id`    — the DOM anchor (`listing-block-<id>`) and the scroll target;
 * `num`   — the printed number, part of the ledger motif;
 * `title` — the micro-caps heading of the block;
 * `hint`  — ONE line under it; there is no room for a paragraph in a dense form;
 * `step`  — the key of the completion step this block satisfies ('' — no step).
 */
export const LISTING_FORM_BLOCKS = [
  {
    id: 'category',
    num: '01',
    title: 'Категорія та тип',
    hint: 'Спочатку розділ і тип оголошення — від них залежать підказки, фільтри й готові списки.',
    step: 'category',
  },
  {
    id: 'content',
    num: '02',
    title: 'Назва та опис',
    hint: 'Назва каже, що це; опис — стан, комплектацію й умови. Контактів в описі бути не повинно.',
    step: 'content',
  },
  {
    id: 'media',
    num: '03',
    title: 'Фото та відео',
    hint: 'До 8 фотографій і одне відео — чіткі кадри без написів і водяних знаків.',
    step: 'media',
  },
  {
    id: 'price',
    num: '04',
    title: 'Ціна та умови',
    hint: 'Ціна, валюта й можливість торгу. Суму покупець бачить у картці оголошення.',
    step: 'details',
  },
  {
    id: 'location',
    num: '05',
    title: 'Місце та доставка',
    hint: 'Місто показує оголошення людям поруч, доставка знімає зайві питання в чаті.',
    step: '',
  },
  {
    id: 'contacts',
    num: '06',
    title: 'Контакти',
    hint: 'Використовуються лише для зв’язку щодо цього оголошення.',
    step: '',
  },
  {
    id: 'publish',
    num: '07',
    title: 'Перевірка та публікація',
    hint: 'Підтвердьте правдивість даних і правила платформи — публікація безкоштовна.',
    step: '',
  },
]

/** The DOM id of one block: the only thing the scroll helpers need to know. */
export const listingBlockDomId = (id) => `listing-block-${id}`

/**
 * A completion step key (`category` · `content` · `media` · `details`) → the
 * block that step lives in. The progress bar and the validation summary scroll
 * by step; the sheet is laid out by block. This is the one translation.
 */
export function scrollTargetForStep(stepKey) {
  const block = LISTING_FORM_BLOCKS.find((item) => item.step === stepKey)
  return block ? block.id : LISTING_FORM_BLOCKS[0].id
}
