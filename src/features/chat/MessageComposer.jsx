import { useState } from 'react'
import { hasForbiddenContent, MAX_MESSAGE_LENGTH } from '../../lib/messageFilter.js'
import { uploadChatImage } from '../../services/chatApi.js'

// The message box of the chat.
//
// The rule of the chat is shown before the visitor types: no Telegram, no
// links, no phone numbers, no @nicknames. The same filter that runs on the
// server (src/lib/messageFilter.js) is used here to warn the sender live, so
// nobody is surprised when a fragment is masked after sending.
//
// Now also supports: photo upload, short video upload (up to 1 minute),
// and emoji reactions.

const EMOJI_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏']

// The limits the server enforces for an attachment, mirrored here so the sender
// learns about a too-big file before waiting for the upload.
const MAX_IMAGE_MB = 10
const MAX_VIDEO_MB = 50
const MAX_ATTACHMENTS = 5

export default function MessageComposer({ onSend, sending, disabled, blockedNotice }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [mediaFiles, setMediaFiles] = useState([])
  const [uploading, setUploading] = useState(false)
  const [showReactions, setShowReactions] = useState(false)

  const trimmed = text.trim()
  const willBeFiltered = trimmed ? hasForbiddenContent(trimmed) : false
  const tooLong = text.length > MAX_MESSAGE_LENGTH

  const handleFileSelect = async (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return

    if (mediaFiles.length + files.length > MAX_ATTACHMENTS) {
      setError(`До одного повідомлення можна додати ${MAX_ATTACHMENTS} файлів`)
      if (event.target) event.target.value = ''
      return
    }

    // A photo and a clip have different ceilings, so each file is measured
    // against its own one — otherwise a 20 MB video would be refused as a photo.
    for (const file of files) {
      const isVideo = file.type.startsWith('video/')
      const limitMb = isVideo ? MAX_VIDEO_MB : MAX_IMAGE_MB
      if (file.size > limitMb * 1024 * 1024) {
        setError(
          isVideo
            ? `Відео завелике — максимум ${MAX_VIDEO_MB} МБ`
            : `Фото завелике — максимум ${MAX_IMAGE_MB} МБ`
        )
        if (event.target) event.target.value = ''
        return
      }
    }

    setUploading(true)
    setError('')
    try {
      const uploaded = []
      for (const file of files) {
        const url = await uploadChatImage(file)
        uploaded.push({ url, type: file.type.startsWith('video/') ? 'video' : 'image', name: file.name })
      }
      setMediaFiles((prev) => [...prev, ...uploaded].slice(0, MAX_ATTACHMENTS))
    } catch (err) {
      setError(err.message || 'Не вдалося завантажити файл')
    } finally {
      setUploading(false)
      if (event.target) event.target.value = ''
    }
  }

  const removeMedia = (index) => {
    setMediaFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const submit = async (event) => {
    event?.preventDefault()
    if ((!trimmed && mediaFiles.length === 0) || sending || disabled || tooLong) return
    setError('')
    try {
      await onSend(trimmed, mediaFiles)
      setText('')
      setMediaFiles([])
    } catch (err) {
      setError(err.message || 'Не вдалося надіслати повідомлення')
    }
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      submit()
    }
  }

  const insertReaction = (emoji) => {
    setText((prev) => prev + emoji)
    setShowReactions(false)
  }

  return (
    <form onSubmit={submit} className="border-t border-line bg-surface p-2.5 sm:p-3">
      {/* One line, not a paragraph: the composer must keep the messages visible
          on a phone, and the rule of the chat is a fact, not an essay. */}
      <p className="mb-1.5 font-sans text-[10px] leading-snug text-text-muted">
        Посилання, телефони, нікнейми й назви месенджерів прибираються автоматично.
      </p>

      {/* Media previews */}
      {mediaFiles.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {mediaFiles.map((file, index) => (
            <div key={index} className="relative group h-16 w-16 rounded-lg overflow-hidden border border-line bg-bg">
              {file.type === 'video' ? (
                <video src={file.url} className="w-full h-full object-cover" muted preload="metadata" />
              ) : (
                <img src={file.url} alt="" className="w-full h-full object-cover" loading="lazy" />
              )}
              <button
                type="button"
                onClick={() => removeMedia(index)}
                className="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-dark/70 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* Media attach button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const input = document.createElement('input')
              input.type = 'file'
              input.accept = 'image/*,video/*'
              input.multiple = true
              input.onchange = handleFileSelect
              input.click()
            }}
            disabled={disabled || sending || uploading || mediaFiles.length >= MAX_ATTACHMENTS}
            className="grid h-11 w-9 shrink-0 place-items-center rounded-lg border border-line text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
            title="Додати фото або відео"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </button>
          {uploading && (
            <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-buy text-white text-[9px] font-bold flex items-center justify-center animate-pulse">
              …
            </span>
          )}
        </div>

        {/* Emoji reactions button */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowReactions(!showReactions)}
            disabled={disabled || sending}
            className="grid h-11 w-9 shrink-0 place-items-center rounded-lg border border-line text-text-muted transition-colors hover:border-primary/50 hover:text-primary disabled:opacity-50"
            title="Вставити смайлик у текст"
            aria-label="Вставити смайлик у текст"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M8 14s1.5 2 4 2 4-2 4-2" />
              <line x1="9" y1="9" x2="9.01" y2="9" />
              <line x1="15" y1="9" x2="15.01" y2="9" />
            </svg>
          </button>

          {showReactions && (
            <div className="absolute bottom-full left-0 mb-2 flex gap-1 rounded-lg border border-line bg-surface p-1.5 shadow-lift">
              {EMOJI_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertReaction(emoji)}
                  className="grid h-8 w-8 place-items-center rounded text-base transition-colors duration-200 hover:bg-bg"
                  title={emoji}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={2}
          disabled={disabled || sending}
          placeholder="Напишіть повідомлення…"
          aria-label="Повідомлення"
          className="min-h-[44px] flex-1 resize-y rounded-lg border border-line bg-bg px-3 py-2 font-sans text-[13px] text-text outline-none transition-colors duration-200 placeholder:text-text-muted/70 focus:border-primary/60 focus:ring-2 focus:ring-primary/15 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={(!trimmed && mediaFiles.length === 0) || sending || disabled || tooLong}
          className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-buy px-3.5 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 sm:px-5"
        >
          {sending ? 'Надсилаємо…' : 'Надіслати'}
        </button>
      </div>

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
        {/* The keyboard hint is for a physical keyboard: on a phone it is noise. */}
        <span className="hidden font-sans text-[10px] text-text-muted sm:inline">
          Enter — надіслати, Shift + Enter — новий рядок
        </span>
        <span
          className={`ml-auto font-sans text-[10px] tabular-nums ${
            tooLong ? 'font-bold text-sold' : 'text-text-muted'
          }`}
        >
          {text.length} / {MAX_MESSAGE_LENGTH}
        </span>
      </div>

      {willBeFiltered && (
        <p className="mt-2 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2 font-sans text-[12px] leading-relaxed text-sold">
          У повідомленні є посилання, телефон або нікнейм — ці фрагменти буде
          прибрано перед відправленням.
        </p>
      )}

      {blockedNotice && (
        <p className="mt-2 rounded-lg border border-line bg-bg px-3 py-2 font-sans text-[12px] leading-relaxed text-text-muted">
          {blockedNotice.reason ||
            'Посилання, телефон або нікнейм прибрано з повідомлення — домовляйтеся тут, у чаті.'}
        </p>
      )}

      {error && (
        <p className="mt-2 rounded-lg border border-sold/30 bg-sold/5 px-3 py-2 font-sans text-[12px] font-semibold text-sold">
          {error}
        </p>
      )}
    </form>
  )
}