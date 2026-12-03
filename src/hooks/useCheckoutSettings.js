// Live content of the checkout page («Покладна»).
//
// The owner edits the page in the admin panel («Оформлення замовлення»): the
// texts live in the `checkoutSettings` record, the delivery and payment methods
// in their own collections. This hook loads them once when the page opens and
// hands the page a complete object — while loading, and if the request fails,
// the defaults from src/data/checkoutDefaults.js are used, so a buyer can always
// place an order.
//
// The API rows are mapped into the shape the checkout form already speaks
// ({ label, hint, city, branch, … }), so the page and the validation never have
// to know where a method came from.
import { useEffect, useState } from 'react'
import { loadCheckoutSettings } from '../services/checkoutApi.js'
import {
  CHECKOUT_SETTINGS_DEFAULTS,
  DELIVERY_METHODS_DEFAULTS,
  PAYMENT_METHODS_DEFAULTS,
} from '../data/checkoutDefaults.js'
import { DELIVERY_METHODS, PAYMENT_METHODS } from '../features/checkout/checkoutOptions.js'

/** API delivery row → the option shape the form renders. */
export const toDeliveryOption = (row) => ({
  id: String(row.id),
  label: row.name,
  hint: row.description,
  price: Number(row.price) || 0,
  freeFrom: Number(row.freeFrom) || 0,
  city: Boolean(row.needsCity),
  branch: Boolean(row.needsBranch),
  branchLabel: row.branchLabel || 'Адреса',
  branchPlaceholder: row.branchPlaceholder || '',
})

/** API payment row → the option shape the form renders. */
export const toPaymentOption = (row) => ({
  id: String(row.id),
  label: row.name,
  hint: row.description,
  requiresInvoice: Boolean(row.requiresInvoice),
})

const initialSettings = () => {
  const { id, ...rest } = CHECKOUT_SETTINGS_DEFAULTS
  return rest
}

export default function useCheckoutSettings() {
  const [state, setState] = useState(() => ({
    settings: initialSettings(),
    deliveryMethods: DELIVERY_METHODS,
    paymentMethods: PAYMENT_METHODS,
    loading: true,
  }))

  useEffect(() => {
    let alive = true
    loadCheckoutSettings()
      .then((data) => {
        if (!alive) return
        const delivery = (data.deliveryMethods || []).map(toDeliveryOption)
        const payment = (data.paymentMethods || []).map(toPaymentOption)
        setState({
          settings: data.settings,
          // An owner who switched every method off still gets a usable page.
          deliveryMethods: delivery.length ? delivery : DELIVERY_METHODS,
          paymentMethods: payment.length ? payment : PAYMENT_METHODS,
          loading: false,
        })
      })
      .catch(() => {
        if (!alive) return
        setState((prev) => ({ ...prev, loading: false }))
      })
    return () => {
      alive = false
    }
  }, [])

  return state
}

export { DELIVERY_METHODS_DEFAULTS, PAYMENT_METHODS_DEFAULTS }
