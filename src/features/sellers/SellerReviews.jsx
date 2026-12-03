import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import RatingStars from '../../components/ui/RatingStars.jsx'
import { useAuth } from '../../store/authStore.jsx'
import { submitReview } from '../../services/sellersApi.js'

// Отзывы о магазине: сводка рейтинга, разбивка по звёздам, список отзывов и
// форма для покупателя. Один отзыв на покупателя — повторная отправка
// обновляет прежний (так решает сервер), поэтому форма честно пишет
// «Змінити відгук», если покупатель уже оценивал магазин.
const dateLabel = (value) => {
  if (!value) return ''
  try {
    return new Date(value).toLocaleDateString('uk-UA', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

const plural = (n, one, few, many) => {
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

export default function SellerReviews({ seller, reviews = [], onSaved }) {
  const { user } = useAuth()
  const [rating, setRating] = useState(0)
  const [hovered, setHovered] = useState(0)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const average = Number(seller?.rating) || 0
  const total = reviews.length

  // Сколько отзывов пришлось на каждую оценку — для полосок разбивки.
  const breakdown = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    reviews.forEach((review) => {
      const value = Math.round(Number(review.rating) || 0)
      if (counts[value] != null) counts[value] += 1
    })
    return counts
  }, [reviews])

  const myReview = user ? reviews.find((r) => String(r.buyerId) === String(user.id)) : null
  const isOwner = user && seller && String(seller.userId) === String(user.id)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setDone(false)

    if (!rating) {
      setError('Поставте оцінку від 1 до 5 зірок')
      return
    }
    if (text.trim().length < 10) {
      setError('Напишіть кілька слів про покупку — мінімум 10 символів')
      return
    }

    setSending(true)
    try {
      await submitReview(seller.id, { rating, text: text.trim() })
      setDone(true)
      setText('')
      setRating(0)
      if (onSaved) await onSaved()
    } catch (err) {
      setError(err.message || 'Не вдалося надіслати відгук')
    } finally {
      setSending(false)
    }
  }

  return (
    <section id="reviews" className="scroll-mt-28">
      <div className="flex flex-col gap-1 border-b border-line pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-sans text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
            Відгуки покупців
          </p>
          <h2 className="mt-1 font-serif text-2xl font-extrabold uppercase tracking-tight text-text sm:text-3xl">
            Що кажуть покупці
          </h2>
        </div>
        <p className="font-sans text-sm text-text-muted">
          {total === 0
            ? 'Ще немає відгуків'
            : `${total} ${plural(total, 'відгук', 'відгуки', 'відгуків')} про магазин`}
        </p>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Сводка рейтинга */}
        <div className="rounded-xl border border-line bg-surface p-5">
          <div className="flex items-end gap-3">
            <span className="font-serif text-5xl font-extrabold leading-none tabular-nums text-text">
              {average > 0 ? average.toFixed(1) : '—'}
            </span>
            <div className="pb-1">
              <RatingStars rating={average} size="md" />
              <p className="mt-1 font-sans text-[11px] uppercase tracking-[0.08em] text-text-muted">
                з 5 можливих
              </p>
            </div>
          </div>

          <ul className="mt-4 space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = breakdown[star] || 0
              const percent = total ? Math.round((count / total) * 100) : 0
              return (
                <li key={star} className="flex items-center gap-2">
                  <span className="w-3 font-sans text-[11px] font-bold tabular-nums text-text-muted">
                    {star}
                  </span>
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="flex-shrink-0 text-buy/60"
                    aria-hidden="true"
                  >
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                  </svg>
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                    <span
                      className="block h-full rounded-full bg-buy transition-all duration-500"
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                  <span className="w-6 text-right font-sans text-[11px] tabular-nums text-text-muted">
                    {count}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        {/* Список отзывов */}
        <div>
          {total === 0 ? (
            <div className="rounded-xl border border-dashed border-line bg-surface/60 px-6 py-12 text-center">
              <p className="font-sans text-sm text-text-muted">
                Цей магазин ще не отримав жодного відгуку. Якщо ви вже купували тут —
                розкажіть іншим, як усе пройшло.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {reviews.map((review) => (
                <li key={review.id} className="rounded-xl border border-line bg-surface p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 flex-shrink-0 place-items-center rounded-full border border-line bg-bg font-sans text-[12px] font-extrabold text-primary">
                        {(review.buyerName || 'П').slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="font-sans text-[13px] font-bold text-text">
                          {review.buyerName || 'Покупець'}
                        </p>
                        <p className="font-sans text-[11px] text-text-muted">
                          {dateLabel(review.createdAt)}
                        </p>
                      </div>
                    </div>
                    <RatingStars rating={review.rating} size="sm" />
                  </div>
                  {review.text && (
                    <p className="mt-3 font-sans text-[13.5px] leading-relaxed text-text-muted">
                      {review.text}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          {/* Форма отзыва */}
          <div className="mt-5 rounded-xl border border-line bg-surface p-5">
            {!user ? (
              <p className="font-sans text-sm text-text-muted">
                Щоб залишити відгук,{' '}
                <Link to="/login" className="font-bold text-primary underline-offset-2 hover:underline">
                  увійдіть в акаунт
                </Link>
                . Відгуки пишуть лише зареєстровані покупці — так вони залишаються чесними.
              </p>
            ) : isOwner ? (
              <p className="font-sans text-sm text-text-muted">
                Це ваш магазин — відгуки про нього пишуть покупці.
              </p>
            ) : (
              <form onSubmit={handleSubmit}>
                <h3 className="font-sans text-[13px] font-bold uppercase tracking-[0.12em] text-text">
                  {myReview ? 'Змінити свій відгук' : 'Залишити відгук'}
                </h3>

                <div className="mt-3 flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = (hovered || rating) >= star
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        onMouseEnter={() => setHovered(star)}
                        onMouseLeave={() => setHovered(0)}
                        aria-label={`Оцінка ${star} з 5`}
                        aria-pressed={rating === star}
                        className="rounded p-0.5 transition-transform duration-150 hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 active:scale-95"
                      >
                        <svg
                          width="26"
                          height="26"
                          viewBox="0 0 24 24"
                          fill={active ? 'currentColor' : 'none'}
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className={active ? 'text-buy' : 'text-line'}
                          aria-hidden="true"
                        >
                          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                        </svg>
                      </button>
                    )
                  })}
                  <span className="ml-1 font-sans text-[12px] font-semibold text-text-muted">
                    {rating ? `${rating} з 5` : 'оберіть оцінку'}
                  </span>
                </div>

                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={3}
                  maxLength={800}
                  placeholder="Як пройшла покупка: стан товару, швидкість відправки, спілкування?"
                  className="mt-3 w-full resize-y rounded-lg border border-line bg-bg px-3 py-2.5 font-sans text-sm text-text placeholder:text-text-muted/70 focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/15"
                />

                {error && (
                  <p className="mt-2 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2 font-sans text-[12px] font-semibold text-sold">
                    {error}
                  </p>
                )}
                {done && (
                  <p className="mt-2 rounded-lg border border-buy/30 bg-buy/5 px-3 py-2 font-sans text-[12px] font-semibold text-buy">
                    Дякуємо! Ваш відгук опубліковано.
                  </p>
                )}

                <div className="mt-3 flex items-center justify-between gap-3">
                  <p className="font-sans text-[11px] leading-relaxed text-text-muted">
                    Посилання, телефони та назви месенджерів у відгуках прибираються.
                  </p>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex flex-shrink-0 items-center gap-2 rounded-lg bg-buy px-4 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {sending ? 'Надсилаємо…' : myReview ? 'Оновити відгук' : 'Опублікувати'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
