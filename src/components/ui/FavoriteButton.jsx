// FavoriteButton — a heart icon that toggles a product in/out of the user's
// favourites list. Requires the user to be signed in; a guest sees a tooltip
// that invites them to log in.
//
// The heart is drawn as a simple SVG outline when inactive and filled when
// active, with a subtle scale bounce on toggle. The filled state is BRONZE, not
// red: red is the `danger`/`sold` signal of the palette («відхилено»,
// «продано»), and a saved listing is not a failure. One colour, one meaning.
// The file name and the icon stay a heart — only the ink is the brand's.

import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFavorites } from '../../store/favoritesStore.jsx'
import { useAuth } from '../../store/authStore.jsx'

export default function FavoriteButton({ productId, kind = 'box', product = {}, size = 'sm', className = '' }) {
  const { user } = useAuth()
  const { isFavorite, toggleFavorite } = useFavorites()
  const navigate = useNavigate()
  const [animating, setAnimating] = useState(false)

  const liked = isFavorite(productId, kind)

  const handleClick = useCallback(
    async (event) => {
      event.preventDefault()
      event.stopPropagation()

      if (!user) {
        navigate('/login')
        return
      }

      setAnimating(true)
      try {
        await toggleFavorite(productId, kind, product)
      } catch {
        // Silently fail — the heart stays in its previous state
      }
      // Brief animation window
      setTimeout(() => setAnimating(false), 300)
    },
    [user, productId, kind, product, toggleFavorite, navigate]
  )

  const sizes = {
    sm: { btn: 'h-8 w-8', icon: 16 },
    md: { btn: 'h-9 w-9', icon: 18 },
    lg: { btn: 'h-10 w-10', icon: 20 },
  }
  const s = sizes[size] || sizes.sm

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={liked ? 'Прибрати з обраного' : 'Додати в обране'}
      title={user ? (liked ? 'Прибрати з обраного' : 'Додати в обране') : 'Увійдіть, щоб додавати в обране'}
      className={`${s.btn} grid place-items-center rounded-lg border transition-all duration-200 active:scale-90 ${
        liked
          ? 'border-primary bg-primary text-white shadow-sm shadow-primary hover:bg-primary hover:border-primary'
          : 'border-line text-text-muted hover:border-primary/50 hover:text-primary hover:bg-primary/[0.07]'
      } ${animating ? 'scale-110' : ''} ${className}`}
    >
      <svg
        width={s.icon}
        height={s.icon}
        viewBox="0 0 24 24"
        fill={liked ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={`transition-transform duration-200 ${animating ? 'scale-125' : ''}`}
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    </button>
  )
}