import { useNavigate } from 'react-router-dom'
import { useCart } from '../store/cartStore.js'

// One action behind every green «Купити» button on the site.
//
// Buying is a single gesture: the product goes into the cart and the buyer is
// taken straight to the invoice page (/checkout) — no detour through the cart,
// no second click. The cart page stays for people who want to change
// quantities before confirming.
//
// Usage:
//   const buyNow = useBuyNow()
//   buyNow({ productId, title, price, image, kind, slug }, qty)
export function useBuyNow() {
  const navigate = useNavigate()
  const { addItem } = useCart()

  return (product, qty = 1) => {
    addItem(product, qty)
    navigate('/checkout')
  }
}
