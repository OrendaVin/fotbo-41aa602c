// Скільки коштує «Тов-баннер» просто зараз — строки, ціни, чинні акції.
//
// ОДНЕ ДЖЕРЕЛО ЦІНИ. Екран не рахує нічого: він читає
// GET /api/product-banner/offer, який складає прайс власника
// (РЕКЛАМА › Ціни та тарифи) і чинну акцію (РЕКЛАМА › Акції та знижки) тим
// самим кодом, яким потім рахує замовлення. Тобто сума, яку покупець бачить на
// формі, — це рівно та сума, яку сервер запише в замовлення; браузер не може
// ні занизити ціну, ні вигадати знижку.
//
// ЗА СЕБЕ ВІДПОВІДАЄ КОЖЕН СТРОК. Кожен рядок прайса несе три числа —
// звичайну ціну, ціну з акцією та економію — і дату, до якої акція діє. Саме
// тому покупцеві не потрібно нічого порівнювати в голові: він бачить
// закреслену ціну, ціну до сплати й скільки зекономить.
//
// ПОМИЛКА НЕ ЛАМАЄ СТОРІНКУ. Якщо прайс не прийшов, форма лишається на екрані
// з чесним «не вдалося завантажити ціни» і кнопкою «Спробувати ще» — покупець
// ніколи не побачить вигадану суму.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchBannerOffer } from '../../services/bannerOrdersApi.js'
import { durationLabel } from '../../lib/promotions.js'

/** Технічний код послуги в прайсі — той самий, що в РЕКЛАМА › Ціни та тарифи. */
export const BANNER_SERVICE_KEY = 'tv_banner'

/** Куди веде оформлення й оплата — одна адреса на весь шлях покупця. */
export const BANNER_ORDER_FORM_PATH = '/advertising/product-banner'

/** Сторінка замовлення: переказ, квитанція, стан показу. */
export function bannerPaymentPath(orderNumber, token = '') {
  const base = `${BANNER_ORDER_FORM_PATH}/${encodeURIComponent(String(orderNumber || ''))}/pay`
  return token ? `${base}?token=${encodeURIComponent(token)}` : base
}

/** «900 ₴» — так суму друкує кожен екран сайту. */
export const moneyLabel = (value) =>
  `${Math.max(0, Math.round(Number(value) || 0)).toLocaleString('uk-UA')} ₴`

const whole = (value) => Math.max(0, Math.round(Number(value) || 0))

/**
 * Один рядок прайса → рядок, який малює форма. Терпимо до назв полів: сервер
 * віддає `finalPrice`, старіші відповіді — `price`; екран однаково покаже ціну.
 */
function normalizeTerm(row = {}) {
  const days = whole(row.days)
  const basePrice = whole(row.basePrice ?? row.price)
  const price = whole(row.finalPrice ?? row.price ?? row.basePrice)
  const saving = Math.max(0, whole(row.discountAmount ?? basePrice - price))

  return {
    days,
    label: String(row.durationLabel || '').trim() || durationLabel(days),
    basePrice,
    price,
    saving: basePrice > price ? saving : 0,
    hasDiscount: basePrice > price && saving > 0,
    promotionId: String(row.promotionId || ''),
    promotionTitle: String(row.promotionTitle || ''),
    discountType: String(row.discountType || ''),
    discountValue: Number(row.discountValue) || 0,
    endsAt: String(row.endsAt || ''),
    endsAtLabel: String(row.endsAtLabel || ''),
    endsLabel: String(row.endsLabel || ''),
  }
}

/** Рядок прайса за кількістю днів — або null, якщо такий строк не продається. */
export function findTerm(terms, days) {
  const wanted = whole(days)
  if (!wanted) return null
  return (Array.isArray(terms) ? terms : []).find((term) => term.days === wanted) || null
}

export default function useBannerQuote() {
  const [payload, setPayload] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    setLoading(true)
    setError('')

    fetchBannerOffer()
      .then((data) => {
        if (!alive) return
        setPayload(data || null)
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setPayload(null)
        setError(err?.message || 'Не вдалося завантажити ціни')
        setLoading(false)
      })

    return () => {
      alive = false
    }
  }, [attempt])

  const reload = useCallback(() => setAttempt((value) => value + 1), [])

  const terms = useMemo(() => {
    const rows = payload?.offer?.terms
    if (!Array.isArray(rows)) return []
    return rows
      .map(normalizeTerm)
      .filter((term) => term.days > 0 && term.price >= 0)
      .sort((a, b) => a.days - b.days)
  }, [payload])

  // Послугу могли зняти з продажу в панелі — тоді форма не має права продавати.
  const onSale = Boolean(payload?.offer?.onSale !== false && terms.length > 0)

  const bestPromotion = useMemo(
    () => terms.find((term) => term.hasDiscount) || null,
    [terms],
  )

  return {
    loading,
    error,
    reload,
    payload,
    terms,
    onSale,
    bestPromotion,
    payment: payload?.payment || null,
    sizes: payload?.sizes || null,
    serviceLabel: payload?.offer?.serviceLabel || 'Тов-баннер',
  }
}
