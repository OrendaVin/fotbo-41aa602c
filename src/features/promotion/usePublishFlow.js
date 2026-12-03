// Публікація оголошення БЕЗ покупки просування — і з нею, але без дублів.
//
// «Опублікувати» більше не створює оголошення негайно. Форма віддає сюди вже
// перевірені дані, хук тримає їх у черзі й відкриває вікно «Бажаєте більше
// переглядів?». Саме оголошення створюється РІВНО ОДИН раз:
//
//   • закрили вікно (✕, Esc) або обрали «Без просування» → звичайна
//     безкоштовна публікація, жодних списань;
//   • обрали VIP чи ТОП → те саме одне оголошення створюється і продавця ведемо
//     на вже наявну сторінку оплати /payment/tier/:id?tier=…&days=…, де ціну
//     рахує сервер, а ряд вмикає лише підтвердження оплати власником. Якщо
//     оголошення ще чекає модератора, просування купити не можна — тоді вікно
//     закривається, а форма пояснює, що ряд доступний після схвалення.
//
// Три референції й тримають цю обіцянку:
//
//   draftRef    — дані, що чекають на рішення продавця (одна чернетка);
//   inFlightRef — запит, що вже летить: подвійний клік не створить два
//                 оголошення, бо другий виклик чекає на той самий проміс;
//   savedRef    — створене оголошення: повернення з вікна чи з оплати не
//                 створює друге (оновлення наявного йде іншим шляхом).
//
// Нічого тут не вирішує про гроші: суму за VIP/ТОП рахує сервер, і жоден ряд
// не вмикається без підтвердження оплати.

import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createProduct, updateProduct } from '../../services/sellersApi.js'
import { isPublicListing } from '../../lib/listingValidation.js'
import { tierPayPath } from './promotionPlans.js'

/** Помилка сервера → те, що бачить продавець (і чи треба йому тариф). */
export function failureOf(err) {
  return {
    message: err?.message || 'Не вдалося зберегти оголошення. Спробуйте ще раз.',
    // Безкоштовні публікації вичерпано — сервер відповів «оберіть тариф».
    plan: Boolean(err?.needsPlan || err?.code === 'quota_exceeded'),
  }
}

export default function usePublishFlow({ editing = false, productId = '', onSaved } = {}) {
  const navigate = useNavigate()

  const [offerOpen, setOfferOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState('')
  const [needsPlan, setNeedsPlan] = useState(false)
  // Продавець обрав VIP/ТОП, але оголошення ще чекає модератора: просування
  // купують лише для опублікованого, тому форма пояснює це замість того, щоб
  // відкрити чек, який відповів би «Спочатку дочекайтесь публікації».
  const [deferredPromotion, setDeferredPromotion] = useState(false)
  // Створене оголошення — щоб форма могла показати «опубліковано», навіть якщо
  // господар сторінки не перемикає екран (кабінет це робить сам).
  const [notice, setNotice] = useState(null)

  const draftRef = useRef(null)
  const savedRef = useRef(null)
  const inFlightRef = useRef(null)

  const finish = useCallback(
    (saved) => {
      setNotice(saved)
      try {
        Promise.resolve(onSaved?.(saved)).catch(() => {})
      } catch (ignored) {
        /* господар сторінки не завалив публікації — оголошення вже на сервері */
      }
    },
    [onSaved]
  )

  const fail = useCallback((err) => {
    const { message, plan } = failureOf(err)
    setError(message)
    setNeedsPlan(plan)
  }, [])

  /** Одне створення на одну чернетку — скільки б разів його не викликали. */
  const saveOnce = useCallback(async (payload) => {
    if (savedRef.current) return savedRef.current
    if (inFlightRef.current) return inFlightRef.current

    setPublishing(true)
    const task = createProduct(payload).then((saved) => {
      savedRef.current = saved
      return saved
    })
    inFlightRef.current = task

    try {
      return await task
    } finally {
      inFlightRef.current = null
      setPublishing(false)
    }
  }, [])

  /**
   * «Опублікувати».
   *
   * Редагування зберігається одразу, без вікна просування: оголошення вже
   * опубліковане, і VIP/ТОП купують окремо з його власної сторінки.
   * Нова публікація спершу питає про просування — нічого ще не створено.
   */
  const submit = useCallback(
    async (payload) => {
      setError('')
      setNeedsPlan(false)
      setNotice(null)
      setDeferredPromotion(false)

      if (editing) {
        setPublishing(true)
        try {
          const saved = await updateProduct(productId, payload)
          finish(saved)
          return saved
        } catch (err) {
          fail(err)
          return null
        } finally {
          setPublishing(false)
        }
      }

      if (publishing) return null
      draftRef.current = payload
      setOfferOpen(true)
      return null
    },
    [editing, productId, publishing, finish, fail]
  )

  /**
   * Закрили вікно або обрали «Без просування» — публікуємо звичайно.
   * Ніяких платних послуг, ніяких списань, жодного другого оголошення.
   */
  const publishFree = useCallback(async () => {
    const draft = draftRef.current
    setOfferOpen(false)
    if (!draft) return null

    draftRef.current = null
    setError('')
    setNeedsPlan(false)
    try {
      const saved = await saveOnce(draft)
      finish(saved)
      return saved
    } catch (err) {
      fail(err)
      return null
    }
  }, [saveOnce, finish, fail])

  /**
   * Обрали VIP чи ТОП: оте саме одне оголошення створюється, і продавець
   * переходить на наявну сторінку оплати з обраним рядом і терміном.
   *
   * Одне виключення, і воно чесне: оголошення, яке ще чекає модератора, купити
   * в ряд не можна — сторінка оплати відповіла б «Спочатку дочекайтесь
   * публікації». Тоді вікно закривається, оголошення лишається опублікованим
   * звичайним чином, а форма каже, що VIP/ТОП можна купити після схвалення.
   */
  const choosePromotion = useCallback(
    async ({ tier = 'vip', days = 0 } = {}) => {
      const draft = draftRef.current
      const row = String(tier).toLowerCase() === 'top' ? 'top' : 'vip'
      if (!draft) {
        setOfferOpen(false)
        return null
      }

      draftRef.current = null
      setError('')
      setNeedsPlan(false)
      try {
        const saved = await saveOnce(draft)
        setOfferOpen(false)
        finish(saved)
        if (!isPublicListing(saved)) {
          setDeferredPromotion(true)
          return saved
        }
        navigate(tierPayPath(saved.id, row, days))
        return saved
      } catch (err) {
        setOfferOpen(false)
        fail(err)
        return null
      }
    },
    [saveOnce, finish, fail, navigate]
  )

  return {
    offerOpen,
    publishing,
    error,
    needsPlan,
    notice,
    deferredPromotion,
    setError,
    setNeedsPlan,
    submit,
    publishFree,
    choosePromotion,
  }
}
