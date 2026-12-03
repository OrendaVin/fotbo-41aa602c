// ── «Переваги MARKET» — сім причин, чому майданчиком користуються ───────────
//
// Це не обіцянки магазину, а можливості платформи, і кожна з них перевіряється
// по сайту:
//
//   categories  — розділи каталогу (бокси, палети, авто, нерухомість, робота…);
//   deals       — типи оголошень у формі подачі: продам / куплю / оренда / обмін /
//                 віддам безкоштовно (src/data/categoryFields.js → LISTING_DEAL_TYPES);
//   placement   — форма в кабінеті: розділ, тип, ціна, місто, фото й відео;
//   chat        — повідомлення між покупцем і продавцем (розділ «Повідомлення»);
//   media       — до 10 фото й відео в оголошенні;
//   promotion   — платні підняття VIP / ТОП із кабінету та сторінки тарифів;
//   cabinet     — «Мій тариф», обрані, історія замовлень і платежів.
//
// Тому в блоці немає нічого, чого сайт не вміє: перевага, яку не можна
// натиснути, — це обман, а не маркетинг.
//
// Кожен рядок має ключ siteTexts (`titleKey` / `textKey`) і запасний текст —
// власник переписує будь-яку фразу в адмінці («Тексти сайту» → «Переваги»),
// не чіпаючи код.

export const BENEFITS = [
  {
    id: 'categories',
    icon: 'grid',
    titleKey: 'benefits.platform.categories.title',
    title: 'Різні категорії товарів і послуг',
    textKey: 'benefits.platform.categories.text',
    text: 'Бокси й палети, електроніка, авто, нерухомість, робота та послуги — в одному каталозі з живими фільтрами.',
  },
  {
    id: 'deals',
    icon: 'swap',
    titleKey: 'benefits.platform.deals.title',
    title: 'Продаж, обмін і оренда',
    textKey: 'benefits.platform.deals.text',
    text: 'Оголошення має тип: продам, куплю, здам в оренду, обміняю або віддам безкоштовно. Фільтр показує саме те, що вам потрібно.',
  },
  {
    id: 'placement',
    icon: 'tag',
    titleKey: 'benefits.platform.placement.title',
    title: 'Зручне розміщення оголошень',
    textKey: 'benefits.platform.placement.text',
    text: 'Форма з підказками: розділ, тип, ціна, місто, характеристики й фото. Перші дві публікації — безкоштовні.',
  },
  {
    id: 'chat',
    icon: 'chat',
    titleKey: 'benefits.platform.chat.title',
    title: 'Спілкування без посередників',
    textKey: 'benefits.platform.chat.text',
    text: 'Чат на майданчику: домовляйтеся про ціну й доставку напряму — листування зберігається в кабінеті.',
  },
  {
    id: 'media',
    icon: 'camera',
    titleKey: 'benefits.platform.media.title',
    title: 'Фото та відео в оголошенні',
    textKey: 'benefits.platform.media.text',
    text: 'Покажіть товар з усіх боків: кілька фото й коротке відео розповідають про стан краще за текст.',
  },
  {
    id: 'promotion',
    icon: 'rocket',
    titleKey: 'benefits.platform.promotion.title',
    title: 'Просування оголошень',
    textKey: 'benefits.platform.promotion.text',
    text: 'VIP і ТОП піднімають оголошення над рештою в каталозі. Кількість підняттів входить у тариф — ви обираєте, яке саме.',
  },
  {
    id: 'cabinet',
    icon: 'user',
    titleKey: 'benefits.platform.cabinet.title',
    title: 'Зрозумілий особистий кабінет',
    textKey: 'benefits.platform.cabinet.text',
    text: 'Мій тариф, залишок публікацій, обрані товари, історія замовлень і платежів — усе в одному місці.',
  },
]

export default BENEFITS
