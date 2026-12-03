// Topics of the FAQ page. The `id` matches the `category` value stored on a
// record in the `faq` collection (admin panel → «Часті питання»), so the owner
// picks a topic from a fixed list and the page groups questions by it.
export const FAQ_CATEGORIES = [
  { id: 'orders', label: 'Замовлення', hint: 'Як купити та змінити замовлення' },
  { id: 'delivery', label: 'Доставка', hint: 'Строки, вартість, перевізники' },
  { id: 'payment', label: 'Оплата', hint: 'Способи оплати та документи' },
  { id: 'product', label: 'Товар', hint: 'Склад боксів і палет, стан речей' },
  { id: 'returns', label: 'Повернення', hint: 'Обмін, пошкодження, кошти' },
  { id: 'support', label: 'Підтримка', hint: 'Зв’язок і консультації' },
]

export const categoryLabel = (id) =>
  FAQ_CATEGORIES.find((item) => item.id === id)?.label || 'Інше'
