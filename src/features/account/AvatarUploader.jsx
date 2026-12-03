import { useRef, useState } from 'react'
import { useAuth } from '../../store/authStore.jsx'

// «Фото профілю» — the one place a visitor puts a face on their account.
//
// JPG, PNG, WEBP and GIF are accepted; a GIF keeps animating everywhere the
// avatar appears (header, cabinet, chat, owner's panel), because it is stored
// and served as an ordinary image. The file goes straight to the server, so the
// new photo is on the account the moment the upload finishes — nothing to save.

const MAX_MB = 12
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

export default function AvatarUploader() {
  const { user, uploadAvatar, updateProfile } = useAuth()
  const inputRef = useRef(null)

  const [busy, setBusy] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const avatarUrl = user?.avatarUrl || ''
  const initial = String(user?.name || '?').trim().charAt(0).toUpperCase() || '?'

  async function onPick(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setError('')
    setNotice('')

    if (file.type && !ALLOWED.includes(file.type)) {
      setError('Підтримуються JPG, PNG, WEBP та GIF')
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`Файл завеликий — до ${MAX_MB} МБ`)
      if (inputRef.current) inputRef.current.value = ''
      return
    }

    setBusy(true)
    try {
      await uploadAvatar(file)
      setNotice(
        file.type === 'image/gif'
          ? 'Анімоване фото збережено — воно рухатиметься на сайті'
          : 'Фото профілю оновлено'
      )
    } catch (err) {
      setError(err?.message || 'Не вдалося завантажити фото')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  async function onRemove() {
    setError('')
    setNotice('')
    setRemoving(true)
    try {
      await updateProfile({ avatarUrl: '' })
      setNotice('Фото прибрано — показуємо ініціал')
    } catch (err) {
      setError(err?.message || 'Не вдалося прибрати фото')
    } finally {
      setRemoving(false)
    }
  }

  return (
    <div className="bg-surface rounded-2xl border border-black/10 shadow-lg shadow-primary/5 p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2" />
          </svg>
        </span>
        <div>
          <h2 className="font-serif text-xl font-bold text-text">Фото профілю</h2>
          <p className="mt-1 text-sm text-text-muted">
            Ваше фото бачать покупці та продавці в чаті. Можна додати звичайне фото або
            анімований GIF — він рухатиметься на сайті.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-center">
        {/* Preview — exactly the round frame the site uses elsewhere */}
        <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-bg">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={user?.name ? `Фото: ${user.name}` : 'Фото профілю'}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="font-serif text-3xl font-extrabold text-text-muted">{initial}</span>
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 font-sans text-sm font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                'Завантажуємо…'
              ) : (
                <>
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="17 8 12 3 7 8" />
                    <line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  {avatarUrl ? 'Змінити фото' : 'Завантажити фото'}
                </>
              )}
            </button>

            {avatarUrl && (
              <button
                type="button"
                onClick={onRemove}
                disabled={removing || busy}
                className="inline-flex items-center gap-2 rounded-xl border border-black/10 bg-black/5 px-4 py-2.5 font-sans text-sm font-semibold text-text transition-all duration-200 hover:border-secondary/50 hover:text-secondary disabled:opacity-60"
              >
                {removing ? 'Прибираємо…' : 'Прибрати'}
              </button>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={onPick}
            className="hidden"
          />

          <p className="mt-3 font-sans text-[12px] leading-relaxed text-text-muted">
            JPG, PNG, WEBP або GIF · до {MAX_MB} МБ. Квадратне фото виглядає найкраще.
          </p>

          {error && (
            <p role="alert" className="mt-2 font-sans text-sm font-semibold text-secondary">
              {error}
            </p>
          )}
          {notice && !error && (
            <p role="status" className="mt-2 font-sans text-sm font-semibold text-buy">
              {notice}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
