import { useState } from 'react'
import { create } from '../../services/api.js'
import { formatUaPhone, isValidUaPhone } from '../../lib/format.js'

// The reply form of a vacancy page. A candidate leaves a name, a phone and an
// optional note; the reply is stored in the `jobApplications` collection, where
// the owner reads it in the admin panel («Відгуки на вакансії»).
//
// The collection is public for POST and private for GET (admin.config.json), so
// a visitor can send a reply but nobody can read other people's replies.
const inputClass =
  'mt-1.5 w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 font-sans text-sm text-text outline-none transition-colors duration-200 placeholder:text-text-muted/60 focus:border-primary/60 focus:ring-2 focus:ring-primary/15'

const labelClass =
  'block font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted'

export default function JobApplyForm({ job }) {
  const [form, setForm] = useState({ name: '', phone: '', message: '' })
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const set = (key) => (event) => {
    const value = event.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
    setError('')
  }

  const onPhone = (event) => {
    setForm((prev) => ({ ...prev, phone: formatUaPhone(event.target.value) }))
    setError('')
  }

  async function onSubmit(event) {
    event.preventDefault()
    const name = form.name.trim()

    if (name.length < 2) return setError('Вкажіть ім’я — мінімум 2 символи')
    if (!isValidUaPhone(form.phone)) return setError('Вкажіть телефон у форматі +380 XX XXX XX XX')

    setSending(true)
    setError('')
    try {
      await create('jobApplications', {
        jobId: job.id,
        jobTitle: job.title,
        company: job.company,
        name,
        phone: form.phone.trim(),
        message: form.message.trim(),
      })
      setSent(true)
    } catch {
      setError('Не вдалося надіслати відгук. Спробуйте ще раз або напишіть у Telegram.')
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-buy/30 bg-buy/5 p-5 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-buy/15 text-buy">
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h3 className="mt-3 font-serif text-lg font-bold text-text">Відгук надіслано</h3>
        <p className="mt-1.5 text-sm text-text-muted">
          Дякуємо! Ми зв’яжемося з вами за номером {form.phone} щодо вакансії «{job.title}».
        </p>
        <button
          type="button"
          onClick={() => {
            setSent(false)
            setForm({ name: '', phone: '', message: '' })
          }}
          className="mt-4 font-sans text-[12px] font-semibold text-primary transition-colors duration-200 hover:text-primary/80"
        >
          Надіслати ще один відгук
        </button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-serif text-lg font-bold text-text">Відгукнутися на вакансію</h2>
      <p className="mt-1 text-[13px] leading-relaxed text-text-muted">
        Залиште ім’я та телефон — ми зв’яжемося й розповімо деталі.
      </p>

      <label className="mt-4 block">
        <span className={labelClass}>Ваше ім’я</span>
        <input
          value={form.name}
          onChange={set('name')}
          placeholder="Олена Ковальчук"
          autoComplete="name"
          className={inputClass}
        />
      </label>

      <label className="mt-3 block">
        <span className={labelClass}>Телефон</span>
        <input
          value={form.phone}
          onChange={onPhone}
          inputMode="tel"
          placeholder="+380 67 123 45 67"
          autoComplete="tel"
          className={inputClass}
        />
      </label>

      <label className="mt-3 block">
        <span className={labelClass}>Коротко про себе</span>
        <textarea
          value={form.message}
          onChange={set('message')}
          rows={4}
          placeholder="Досвід роботи, коли можете почати, зручний графік…"
          className={`${inputClass} resize-y leading-relaxed`}
        />
      </label>

      {error && (
        <p className="mt-3 rounded-lg border border-sold/30 bg-sold/10 px-3.5 py-2.5 font-sans text-[13px] text-sold">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={sending}
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-buy px-5 py-3 font-sans text-sm font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:opacity-60"
      >
        {sending ? 'Надсилаємо…' : 'Надіслати відгук'}
      </button>

      <p className="mt-2.5 text-center font-sans text-[11px] text-text-muted/70">
        Надсилаючи форму, ви погоджуєтесь на обробку контактних даних для цієї вакансії.
      </p>
    </form>
  )
}
