import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuthSettings } from '../../store/authSettings.jsx'
import { getAuthSettings } from '../../services/settingsApi.js'
import { AdminIcon, TONE_CLASSES, dateTime } from './adminNav.js'
import { authAccessSummary } from './panels.js'

// «Доступ і реєстрація» — every door of the site on one screen.
//
// Four switches: the sign-in form, the registration form, the shops (sellers,
// ratings, reviews, seller cabinet) and the buyer ↔ seller chat. Switching one
// off removes it from the storefront — the header button, the section, the
// "write to seller" button — replaces the page with a calm notice and, the part
// that actually matters, makes the server refuse the request, so a script that
// posts straight to /api/auth/login gets nothing either.
//
// Nothing is saved until «Зберегти» is pressed, and the preview on the right
// always shows the SAVED state, so the owner can see the difference between what
// the site looks like now and what it will look like after saving.
//
// The panel itself is never affected: the owner keeps full access to buyers,
// shops, chats and moderation whatever these switches say.

const SWITCHES = [
  {
    id: 'loginEnabled',
    title: 'Вхід в акаунт',
    description:
      'Коли вимкнено, у шапці зникає кнопка «Увійти», а сторінка входу показує, що вхід тимчасово закритий. Ті, хто вже увійшов, залишаються в акаунті.',
    icon: ['M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4', 'M10 17l5-5-5-5', 'M15 12H3'],
    onLabel: 'Вхід відкритий',
    offLabel: 'Вхід закритий',
  },
  {
    id: 'registrationEnabled',
    title: 'Реєстрація покупця',
    description:
      'Коли вимкнено, нові покупці не можуть створити акаунт: форма реєстрації замінена повідомленням, а сервер відхиляє спроби створити акаунт напряму.',
    icon: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M19 8v6', 'M22 11h-6'],
    onLabel: 'Реєстрація відкрита',
    offLabel: 'Реєстрація закрита',
  },
  {
    id: 'sellerRegisterEnabled',
    title: 'Продавці та магазини',
    description:
      'Розділ «Продавці», лента топ-продавців, рейтинги й відгуки, кабінет продавця та додавання товарів. Вимкнено — на сайті немає жодної згадки про магазини, а каталог показує лише ваші власні позиції.',
    icon: ['M3 9l1.6-5h14.8L21 9', 'M4 9v11h16V9', 'M9 20v-6h6v6'],
    onLabel: 'Продавці на сайті',
    offLabel: 'Продавців прибрано',
    needsAccounts: true,
  },
  {
    id: 'chatEnabled',
    title: 'Чат покупця з продавцем',
    description:
      'Кнопка «Написати продавцю» на сторінці товару та сторінка повідомлень. Вимкнено — листування зникає з сайту, а сервер відхиляє нові повідомлення.',
    icon: ['M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z'],
    onLabel: 'Чат працює',
    offLabel: 'Чат прибрано',
    needsAccounts: true,
  },
]

function Switch({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50 ${
        checked ? 'border-buy/40 bg-buy' : 'border-line bg-text-muted/25'
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

function Card({ children, className = '' }) {
  return <section className={`rounded-2xl border border-line bg-surface ${className}`}>{children}</section>
}

/** One line of the storefront preview: what a visitor sees, or that it is gone. */
function PreviewRow({ label, visible }) {
  return (
    <li className="flex items-start gap-2.5">
      <span
        className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
          visible ? 'bg-buy/10 text-buy' : 'bg-danger/10 text-danger'
        }`}
      >
        <AdminIcon paths={visible ? ['M20 6 9 17l-5-5'] : ['M18 6 6 18', 'M6 6l12 12']} className="h-3 w-3" />
      </span>
      <span
        className={`min-w-0 text-xs leading-relaxed ${
          visible ? 'font-semibold text-text' : 'text-text-muted line-through decoration-danger/40'
        }`}
      >
        {label}
      </span>
    </li>
  )
}

export default function AuthAccessPanel() {
  const {
    loginEnabled,
    registrationEnabled,
    sellerRegisterEnabled,
    chatEnabled,
    updatedAt,
    updatedBy,
    loading,
    save,
    refresh,
  } = useAuthSettings()

  // The saved state, as the site sees it right now.
  //
  // The context exposes the DERIVED chat flag (off while accounts are closed),
  // but the panel must show the owner's own switch — otherwise saving would
  // silently overwrite a chat that was merely inactive. So the raw record is
  // read straight from the API and kept in sync after every save.
  const [raw, setRaw] = useState(null)

  useEffect(() => {
    let alive = true
    getAuthSettings().then((next) => {
      if (alive) setRaw(next)
    })
    return () => {
      alive = false
    }
  }, [])

  const saved = useMemo(() => {
    const source = raw || { loginEnabled, registrationEnabled, sellerRegisterEnabled, chatEnabled }
    return {
      loginEnabled: source.loginEnabled !== false,
      registrationEnabled: source.registrationEnabled !== false,
      sellerRegisterEnabled: source.sellerRegisterEnabled !== false,
      chatEnabled: source.chatEnabled !== false,
    }
  }, [raw, loginEnabled, registrationEnabled, sellerRegisterEnabled, chatEnabled])

  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  // The context may resolve after the first paint — follow it until the owner
  // starts editing, so the switches never show a stale value.
  useEffect(() => {
    setDraft(saved)
  }, [saved])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const dirty = SWITCHES.some((item) => Boolean(draft[item.id]) !== Boolean(saved[item.id]))
  const summary = authAccessSummary(saved)
  const draftSummary = authAccessSummary(draft)

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const next = await save(draft)
      setRaw(next)
      await refresh()
      setNotice('Збережено. Сайт уже працює за новими правилами.')
    } catch (err) {
      setError(String(err?.message || err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Heading */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-serif text-2xl font-bold text-text">Доступ і реєстрація</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-text-muted">
            Чотири перемикачі, які повністю вимикають усе, що пов’язано з користувачами: вхід, реєстрацію,
            продавців і чат. Вимкнене зникає з сайту та відхиляється сервером. Каталог, кошик і замовлення
            працюють завжди.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            TONE_CLASSES[summary.tone] || TONE_CLASSES.neutral
          }`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {summary.label}
        </span>
      </div>

      {notice ? (
        <div role="status" className="rounded-xl border border-buy/30 bg-buy/10 px-4 py-3 text-sm font-medium text-buy">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Switches */}
        <div className="space-y-4">
          {SWITCHES.map((item) => {
            const on = Boolean(draft[item.id])
            // Shops and the chat live inside accounts: while both doors of an
            // account are closed they cannot work, whatever their own switch says.
            const inactive = item.needsAccounts && !draftSummary.accounts
            return (
              <Card key={item.id} className={`p-5 ${inactive ? 'opacity-80' : ''}`}>
                <div className="flex items-start gap-4">
                  <span
                    className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                      on && !inactive ? 'bg-buy/10 text-buy' : 'bg-danger/10 text-danger'
                    }`}
                  >
                    <AdminIcon paths={item.icon} className="h-5 w-5" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-serif text-base font-bold text-text">{item.title}</h2>
                      <div className="flex items-center gap-2.5">
                        <span className={`text-xs font-semibold ${on && !inactive ? 'text-buy' : 'text-danger'}`}>
                          {inactive ? 'Не діє' : on ? item.onLabel : item.offLabel}
                        </span>
                        <Switch
                          checked={on}
                          disabled={loading || saving}
                          label={item.title}
                          onChange={(next) => setDraft((prev) => ({ ...prev, [item.id]: next }))}
                        />
                      </div>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-text-muted">{item.description}</p>
                    {inactive ? (
                      <p className="mt-2 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[11px] leading-relaxed text-warn">
                        Зараз не діє: вхід і реєстрацію покупця закрито, тому продавці та чат теж прибрані з
                        сайту. Увімкніть хоча б один вхід — і цей перемикач знову почне працювати.
                      </p>
                    ) : null}
                  </div>
                </div>
              </Card>
            )
          })}

          {/* Save bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-5 py-4">
            <p className="text-xs leading-relaxed text-text-muted">
              {dirty
                ? 'Є незбережені зміни — сайт поки працює за старими правилами.'
                : updatedAt
                  ? `Остання зміна: ${dateTime(updatedAt)}${updatedBy ? ` · ${updatedBy}` : ''}`
                  : 'Змін ще не було.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDraft(saved)}
                disabled={!dirty || saving}
                className="rounded-lg border border-line px-4 py-2 text-sm font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-text disabled:opacity-50"
              >
                Скасувати
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!dirty || saving}
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-white shadow-md shadow-primary/25 transition hover:brightness-110 disabled:opacity-50"
              >
                {saving ? 'Зберігаємо…' : 'Зберегти'}
              </button>
            </div>
          </div>
        </div>

        {/* Live preview of the storefront */}
        <Card className="h-fit p-5">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
              <AdminIcon name="eye" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h2 className="font-serif text-base font-bold text-text">Як це бачить покупець</h2>
              <p className="text-[11px] leading-relaxed text-text-muted">За збережених налаштувань.</p>
            </div>
          </div>

          {/* Mini header */}
          <div className="mt-4 rounded-xl border border-line bg-bg p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-serif text-sm font-extrabold text-text">Market</span>
              <div className="flex items-center gap-1.5">
                {saved.loginEnabled ? (
                  <span className="inline-flex items-center gap-1 rounded-lg border border-black/10 bg-black/5 px-2 py-1 text-[11px] font-semibold text-text">
                    <AdminIcon
                      paths={['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8']}
                      className="h-3 w-3"
                    />
                    Увійти
                  </span>
                ) : (
                  <span className="rounded-lg border border-dashed border-line px-2 py-1 text-[11px] font-semibold text-text-muted/70">
                    кнопки немає
                  </span>
                )}
                <span className="rounded-lg bg-primary px-2 py-1 text-[11px] font-semibold text-white">Кошик</span>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text">Каталог</span>
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text">Бокси</span>
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text">Палети</span>
              {summary.sellers ? (
                <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text">Продавці</span>
              ) : (
                <span className="rounded-md border border-dashed border-line px-1.5 py-0.5 text-[10px] font-semibold text-text-muted/60 line-through">
                  Продавці
                </span>
              )}
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text">Статті</span>
              <span className="rounded-md bg-black/5 px-1.5 py-0.5 text-[10px] font-semibold text-text">FAQ</span>
            </div>
          </div>

          <ul className="mt-4 space-y-2.5">
            {summary.storefront.map((row) => (
              <PreviewRow key={row.id} label={row.label} visible={row.visible} />
            ))}
          </ul>

          {dirty ? (
            <p className="mt-4 rounded-lg border border-warn/40 bg-warn/10 px-3 py-2 text-[11px] leading-relaxed text-warn">
              Після збереження: {draftSummary.label.toLowerCase()}.
            </p>
          ) : null}

          {/* The panel is never affected by these switches. */}
          <div className="mt-4 rounded-xl border border-line bg-bg px-3 py-2.5">
            <p className="flex items-start gap-2 text-[11px] leading-relaxed text-text-muted">
              <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-buy/10 text-buy">
                <AdminIcon paths={['M20 6 9 17l-5-5']} className="h-2.5 w-2.5" />
              </span>
              <span>
                <span className="font-semibold text-text">Панель керування працює завжди.</span> Покупці, магазини,
                чати й перевірка товарів залишаються доступними вам незалежно від цих перемикачів.
              </span>
            </p>
          </div>

          <div className="mt-4 border-t border-line pt-3">
            <Link
              to="/admin/protection"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              Що ще захищає сайт
              <AdminIcon paths={['M9 18l6-6-6-6']} className="h-3 w-3" />
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}
