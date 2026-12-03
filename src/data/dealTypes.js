// Deal types — «Продаж», «Оренда», «Купівля».
//
// The real-estate section is the one place where a listing is not simply "for
// sale": a flat can be sold, rented out, or wanted by a buyer. The same three
// words drive every screen that cares:
//   • the catalog filter of the «Нерухомість» section (CatalogFilters),
//   • the seller's form (SellerProductForm) — the deal type is asked for first,
//   • the product page and the catalog card, which print the chosen value,
//   • the admin panel, where the same values are declared in admin.config.json.
//
// The value is stored on the listing as `attr_dealType` — the flat `attr_<key>`
// naming rule of src/data/categoryFields.js, so the generic admin form can read
// and write it like any other characteristic.

export const DEAL_TYPE_KEY = 'dealType'

export const DEAL_TYPES = [
  {
    value: 'Продаж',
    label: 'Продаж',
    hint: 'Ви продаєте об’єкт — покупець платить повну вартість',
  },
  {
    value: 'Оренда',
    label: 'Оренда',
    hint: 'Ви здаєте об’єкт — ціна вказується за добу або за місяць',
  },
  {
    value: 'Купівля',
    label: 'Купівля',
    hint: 'Ви шукаєте об’єкт — розмістіть заявку на купівлю',
  },
]

export const DEAL_TYPE_VALUES = DEAL_TYPES.map((deal) => deal.value)

/** The deal type of one listing, or '' when it was never chosen. */
export const dealTypeOf = (item) => String(item?.attr_dealType || '').trim()

/** The label to print for a listing — the stored value itself. */
export const dealTypeLabel = (item) => dealTypeOf(item)

/** A short badge for a catalog card: «Продаж», «Оренда», «Купівля». */
export const dealTypeShort = (item) => dealTypeOf(item)
