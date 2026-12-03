// ── ONE BANNER, FILLED IN ON ONE SCREEN ───────────────────────────────────
//
// The panel is the whole form: page → place → size → picture → link, price,
// period → draft or publish. Everything the earlier steps of this programme
// built is USED here, never copied:
//
//   the pages      src/lib/sitePages.js — the Router's own routes and the
//                  catalog's own categories (BannerPagePicker);
//   the places     db.json → adSlots, through the options endpoint, with the
//                  sizes the storefront draws from (BannerSlotPicker,
//                  BannerDevicePreview → BannerFitPreview);
//   the rules      src/lib/bannerSchedule.js — validation, the six statuses, the
//                  lifecycle moves, the history. The server runs the same
//                  function, so the panel never refuses something the save would
//                  accept, and never promises something it would refuse;
//   the writing    src/services/bannerFormApi.js only — no fetch here.
//
// THE SIZE IS NOT A FIELD. It is read off the chosen place ("Крок 03"), which is
// why the owner sets 1200 × 600 once, on the place, and every banner that stands
// there is drawn at that size on all three screens.
//
// TWO BUTTONS, TWO PROMISES
//
//   «Зберегти чернетку»  the banner is stored and NOT shown. A draft may be half
//                        filled: that is what a draft is for;
//   «Опублікувати»       everything the site needs is required — a picture, a
//                        page, a place, a period that has not already ended —
//                        and the banner appears on the chosen page in the chosen
//                        place at once (or on its start date, if that is ahead).
//
// AND ONE CHECK BESIDE THEM. Passing the publication gate is not publishing: the
// ship of eight conditions can be met while the owner still wants to look at the
// dates once more, so the gate's verdict can be RECORDED instead — «Позначити
// готовим» writes «Готовий до публікації» into the row and leaves every page of
// the site exactly as it is. The verdict is the server's (one checklist, the same
// eight facts), so the state means what it says and the publication stays a
// separate decision of the owner.
//
// Every save goes through the API and the history log the server writes, so a
// picture, a price or a period is never lost by closing the tab.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  editBanner,
  loadBannerFormOptions,
  listBanners,
  saveBanner,
  actOnBanner,
  tickBannerLifecycle,
  loadBannerLifecycleStatus,
} from '../../../services/bannerFormApi.js'
import {
  bannerStatus,
  bannerOutranks,
  bannerStatusLabel,
  isFamilyPageId,
  placeHolder,
  placeTakenMessage,
  scheduleLabel,
} from '../../../lib/bannerSchedule.js'
import { pageTypeLabel } from '../../../lib/pageTypes.js'
import { getSitePages } from '../../../lib/sitePages.js'
import { AdminIcon, ICONS } from '../adminNav.js'
import { bannerAdsPath } from '../bannerAdsNav.js'
import BannerPagePicker from './BannerPagePicker.jsx'
import { buildPagePickerIndex } from './pagePickerIndex.js'
import BannerInfoFields from './BannerInfoFields.jsx'
import BannerPricingBlock from './BannerPricingBlock.jsx'
import BannerScheduleFields from './BannerScheduleFields.jsx'
import BannerSlotPicker from './BannerSlotPicker.jsx'
import BannerDevicePreview from './BannerDevicePreview.jsx'
import BannerPreviewPanel from './BannerPreviewPanel.jsx'
import BannerImageUploadField from './BannerImageUploadField.jsx'
import BannerHistoryDialog from './BannerHistoryDialog.jsx'
import BannerPublishGate from './BannerPublishGate.jsx'
import BannerStateBar from './BannerStateBar.jsx'
import { actionMeta, actionNotice } from './bannerStatusActions.js'
import {
  BTN_DARK,
  BTN_GHOST,
  BTN_GOLD,
  ERROR_TEXT,
  EYEBROW,
  HEAD_HINT,
  HEAD_TITLE,
  NOTE_TEXT,
  PANEL,
  PANEL_BODY,
  PANEL_HEAD,
  WARN_TEXT,
  messageOf,
  problemsCount,
} from './bannerAdsUi.js'
import {
  actionLabels,
  draftFromBanner,
  draftIsDirty,
  draftIsEmpty,
  emptyDraft,
  formModeOf,
  occupiedPlaces,
  pageFieldsOf,
  pageOfDraft,
  pageSummaryOf,
  payloadOf,
  placeGroups,
  problemsOf,
  publishChecklist,
  scheduleClampSentence,
  sizeGuardOf,
  slotOfDraft,
} from './bannerFormDraft.js'

/** A short sentence about what the saved banner now is. */
function savedSentence(row, { queued = null } = {}) {
  if (!row) return 'Збережено.'
  const status = bannerStatus(row, Date.now())
  const label = bannerStatusLabel(status)
  const schedule = scheduleLabel(row)
  const base =
    status === 'active'
      ? `Банер на сайті — показується просто зараз (${schedule}).`
      : status === 'scheduled'
        ? `Банер опубліковано, показ почнеться ${schedule.replace(/^з /, '')}.`
        : status === 'draft'
          ? 'Чернетку збережено. На сайті вона не показується.'
          : status === 'ready'
            ? // «Готовий до публікації» is a state of the RECORD, not of the site:
              // the one sentence that has to survive a save is that nothing is
              // shown yet, or the owner closes the tab believing otherwise.
              'Зміни збережено. Банер позначено «Готовий до публікації» — на сайті його ще немає: показ почнеться з кнопки «Опублікувати».'
            : `Стан банера: ${label.toLowerCase()}. ${schedule}.`
  // Published into a place that already draws somebody else's strip: the save
  // succeeded and the banner is queued — saying «показується просто зараз» here
  // would be the exact sentence the owner later calls to complain about.
  if (queued && (status === 'active' || status === 'scheduled')) {
    return `${base} ${placeTakenMessage(queued)}`
  }
  return base
}

export default function BannerFormPanel({ bannerId = '', onSaved = null, initialNotice = '' }) {
  const navigate = useNavigate()
  const [options, setOptions] = useState(null)
  const [optionsError, setOptionsError] = useState('')
  const [currentId, setCurrentId] = useState(String(bannerId || ''))
  const [banner, setBanner] = useState(null)
  // Every banner on the site, not only the one being edited: a place draws one
  // strip at a time, so the form has to know what the places already hold before
  // it offers them.
  const [allBanners, setAllBanners] = useState([])
  const [draft, setDraft] = useState(emptyDraft)
  const [loadingBanner, setLoadingBanner] = useState(Boolean(bannerId))
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState({})
  const [warnings, setWarnings] = useState({})
  const [error, setError] = useState('')
  // A save that moved the form to its own address leaves ONE sentence behind
  // (`location.state.notice`): the new form instance starts with it instead of a
  // silent field, so «Чернетку збережено» is not lost by the move.
  const [notice, setNotice] = useState(String(initialNotice || ''))
  // The state of the banner being edited is also changed FROM HERE: pausing,
  // resuming, taking it down and reading its log are decisions about the same
  // banner the fields below describe, so the owner should not have to leave the
  // form to make them. `moving` names the move in flight (one at a time) and
  // `now` is the minute the pill and the moves are read at — a form left open
  // past an ending turns «Активний» into «Строк минув» by itself.
  const [moving, setMoving] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  // The automation's own heartbeat (part 7.4): «остання перевірка 12:03». Read
  // once when a stored banner is opened, so the owner can tell a working clock
  // from a stopped one without a terminal.
  const [clock, setClock] = useState(null)
  const [ticking, setTicking] = useState(false)

  const pages = useMemo(() => getSitePages(), [])
  // The picker's index, built once per page list: the form reads the chosen
  // page's own name and its catalogue branch from it, so what is STORED is the
  // same text the picker printed («Каталог · Одяг · Кросівки») — not a second
  // derivation that could disagree with the row the owner clicked.
  const pageIndex = useMemo(() => buildPagePickerIndex(pages), [pages])
  const slots = options?.slots || []
  const settings = options?.settings || null

  // ── The vocabulary and the places, once ────────────────────────────────
  useEffect(() => {
    let alive = true
    loadBannerFormOptions()
      .then((data) => {
        if (!alive) return
        setOptions(data)
        setOptionsError('')
      })
      .catch((loadError) => {
        if (!alive) return
        setOptionsError(
          loadError?.status === 401
            ? 'Сесія панелі завершилася — увійдіть у панель ще раз.'
            : String(loadError?.message || 'Не вдалося прочитати рекламні місця.')
        )
      })
    return () => {
      alive = false
    }
  }, [])

  // ── Every banner of the site: the one being edited, and its neighbours ──
  //
  // This read happens whether or not the address names a banner, because a NEW
  // banner needs the same fact: a place draws one strip at a time, so the form
  // must know what each place already holds before it offers that place. One
  // request answers both questions.
  useEffect(() => {
    let alive = true
    if (currentId) setLoadingBanner(true)
    listBanners()
      .then((data) => {
        if (!alive) return
        const rows = Array.isArray(data?.banners) ? data.banners : []
        setAllBanners(rows)
        if (!currentId) return
        const row = rows.find((one) => String(one.id) === String(currentId)) || null
        setBanner(row)
        setDraft(row ? draftFromBanner(row) : emptyDraft())
        if (!row) setError('Банер не знайдено — можливо, його видалено. Заповніть форму заново.')
      })
      .catch((loadError) => {
        if (!alive) return
        // A brand-new banner can still be filled in without the neighbours: the
        // form works, only the «зайняте» marks would be missing — so the failure
        // is reported where it changes something, on an existing banner.
        if (currentId) setError(String(loadError?.message || 'Не вдалося прочитати банер.'))
      })
      .finally(() => {
        if (alive) setLoadingBanner(false)
      })
    return () => {
      alive = false
    }
  }, [currentId])

  /** Re-reads the neighbours after a save or a move, so the marks tell the truth. */
  const refreshBanners = useCallback(() => {
    listBanners()
      .then((data) => setAllBanners(Array.isArray(data?.banners) ? data.banners : []))
      .catch(() => {
        // The marks are a courtesy, not a rule: a failed refresh leaves the
        // previous ones on screen instead of blanking the form.
      })
  }, [])

  /**
   * Re-reads the row the form is editing — and ONLY the row.
   *
   * The draft is deliberately left alone: this runs after the automation has
   * moved the clock (or after the owner pressed «перевірити строки»), and the
   * fields the owner is in the middle of typing must not be replaced by the
   * stored ones. What changes is the state strip, the lifecycle block and the
   * history count — the facts about the banner, not the form.
   */
  const reloadBanner = useCallback(async () => {
    if (!currentId) return null
    const data = await listBanners()
    const rows = Array.isArray(data?.banners) ? data.banners : []
    setAllBanners(rows)
    const row = rows.find((one) => String(one.id) === String(currentId)) || null
    if (row) setBanner(row)
    return row
  }, [currentId])

  // ── The heartbeat of the automation ────────────────────────────────────
  //
  // Reading only, and a failure is not an error the owner has to deal with: the
  // strip simply prints its sentence without the «остання перевірка» time.
  useEffect(() => {
    let alive = true
    loadBannerLifecycleStatus()
      .then((data) => {
        if (alive) setClock(data || null)
      })
      .catch(() => {
        if (alive) setClock(null)
      })
    return () => {
      alive = false
    }
  }, [currentId])

  /**
   * «Перевірити строки зараз» — the owner's own press on the same clock the
   * server runs every minute.
   *
   * It is not a second mechanism: `POST /api/banner-lifecycle/tick` plans the
   * transitions from the stored dates and applies them through the engine's own
   * markers, so pressing it twice (or a second after the automatic tick) records
   * nothing twice. Afterwards the row is re-read, so «Запланований» becomes
   * «Активний» on screen at the same moment it becomes true on the site — and
   * the sentence says exactly what moved, or that nothing was due.
   */
  const checkClock = useCallback(async () => {
    if (ticking) return
    setTicking(true)
    setError('')
    setNotice('')
    try {
      const run = await tickBannerLifecycle()
      await reloadBanner()
      setNow(Date.now())
      loadBannerLifecycleStatus()
        .then((data) => setClock(data || null))
        .catch(() => {})
      const activated = Number(run?.activated) || 0
      const completed = Number(run?.completed) || 0
      const scanned = Number(run?.scanned) || 0
      const moved = [activated ? `розпочато показ: ${activated}` : '', completed ? `завершено: ${completed}` : '']
        .filter(Boolean)
        .join(', ')
      setNotice(
        moved
          ? `Строки перевірено (${scanned}) — ${moved}. Записи та історія збережені.`
          : `Строки перевірено (${scanned}) — змін немає: усі дати вже відповідають стану банерів.`
      )
    } catch (failure) {
      setError(String(failure?.message || 'Не вдалося перевірити строки показу.'))
    } finally {
      setTicking(false)
    }
  }, [ticking, reloadBanner])

  // ── Which places already draw somebody's banner on these pages ────────
  //
  // Recomputed whenever the page, the place or the neighbours change: the same
  // key may be free for the front page and taken for the catalogue, and a strip
  // «зайняте» that never changes would be a lie.
  const occupied = useMemo(
    () => occupiedPlaces(slots, draft, allBanners, { now, selfId: currentId }),
    [slots, draft, allBanners, now, currentId]
  )

  // ── The minute the state is read at ────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60 * 1000)
    return () => clearInterval(id)
  }, [])

  // ── Field by field ─────────────────────────────────────────────────────
  const setField = useCallback((key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => (prev[key] ? { ...prev, [key]: '' } : prev))
    setNotice('')
  }, [])

  /**
   * A page chosen → its fields are set together, and the place is kept only if
   * it still stands on that page. When the page sells exactly one place it is
   * chosen for the owner: one option is not a decision.
   */
  const choosePage = useCallback(
    (page) => {
      setDraft((prev) => {
        const next = { ...prev, ...pageFieldsOf(page, pageIndex) }
        const group = placeGroups(slots, next)
        const keeps = group.drawn.some((slot) => String(slot.key) === String(prev.slotKey))
        if (!keeps) next.slotKey = group.drawn.length === 1 ? group.drawn[0].key : ''
        return next
      })
      setErrors((prev) => ({ ...prev, pageId: '', pageType: '', slotKey: '' }))
      setWarnings((prev) => (prev.slotKey ? { ...prev, slotKey: '' } : prev))
      setNotice('')
    },
    [slots, pageIndex]
  )

  const chooseSlot = useCallback((slotKey) => {
    setField('slotKey', String(slotKey || ''))
    setErrors((prev) => ({ ...prev, slotKey: '' }))
    // The sentence about a taken place was about the PREVIOUS place: it must not
    // follow the owner to the next one.
    setWarnings((prev) => (prev.slotKey ? { ...prev, slotKey: '' } : prev))
  }, [setField])

  const applyImage = useCallback((next) => {
    setDraft((prev) => ({
      ...prev,
      imageUrl: next?.url || '',
      imageWidth: next?.width || '',
      imageHeight: next?.height || '',
      filename: next?.filename || '',
      imageFilename: next?.filename || '',
      avgColor: next?.avgColor || '',
    }))
    setErrors((prev) => ({ ...prev, imageUrl: '' }))
    setNotice('')
  }, [])

  // ── The banner's own state, changed from the form ──────────────────────
  /**
   * Prepare · publish · pause · resume · unpublish of the banner being edited.
   *
   * The fields below are NOT resaved by this: the server's move changes the
   * state of the stored row and writes the line in its history, exactly as the
   * same button does in the list. When the server refuses because the paid
   * period is over, the sentence lands under the date field it talks about —
   * the fix is two centimetres away instead of a hunt through the panel.
   *
   * «Позначити готовим» travels through here too, so the ONE wire between the
   * panel and the moves carries every move: the gate's verdict is written by the
   * same server call, refused with the same per-field sentences, and reported in
   * the same sentence at the top.
   */
  const move = async (meta) => {
    if (!currentId || moving) return
    if (meta.confirm && typeof window !== 'undefined' && !window.confirm(meta.confirm)) return
    setMoving(meta.id)
    setError('')
    setNotice('')
    try {
      const answer = await actOnBanner(currentId, meta.id)
      const row = answer?.banner || null
      if (row) setBanner(row)
      setNotice(actionNotice(meta.id, row || banner, Date.now()))
      // The server answers a move onto the site with «ця позиція вже зайнята»
      // when another banner holds it: the sentence belongs under the place
      // field, which is where the fix is.
      if (answer?.warning) setWarnings((prev) => ({ ...prev, slotKey: answer.warning }))
      setNow(Date.now())
      refreshBanners()
      onSaved?.(row)
    } catch (failure) {
      const message = String(failure?.message || 'Не вдалося змінити стан банера.')
      setError(message)
      // The publish gate answers with `{ title: '…', imageUrl: '…' }` — one
      // sentence per field. They belong UNDER their inputs, not in one bar:
      // the strip above the buttons lists the same fields, so the owner reads
      // the reason twice in the two places he is already looking.
      if (failure?.fields && Object.keys(failure.fields).length) {
        setErrors((prev) => ({ ...prev, ...failure.fields }))
      }
      if (/строк|дату завершення/i.test(message)) {
        setErrors((prev) => ({ ...prev, endsAt: message }))
      }
    } finally {
      setMoving('')
    }
  }

  /**
   * «Позначити готовим» — the gate's verdict, recorded.
   *
   * It is a CHECK and not a publication, and the panel says so in three places
   * at once: the button is quiet rather than gold, the sheet that asks it is the
   * checklist of eight conditions, and the sentence after it ends with «на сайті
   * його ще немає». The server runs the same checklist on the STORED row, so a
   * banner that the form believes ready and the server does not is refused with
   * the sentences that go under the fields that caused them.
   */
  const prepareReady = () => move(actionMeta('prepare'))

  // ── Saving ─────────────────────────────────────────────────────────────
  const selectedPage = pageOfDraft(draft, pages)
  const selectedSlot = slotOfDraft(slots, draft.slotKey)
  // The place's own size (or the reason there is none), read once and handed to
  // the blocks that only SUMMARISE it — the banner card never types a size.
  const sizeGuard = sizeGuardOf(selectedSlot)
  // The page in words: the picker's own name and branch while the page is still
  // one of the site's, and the name the banner STORED once it is not. Only the
  // five page fields are watched, so typing a title does not rebuild the index.
  const pageSummary = useMemo(
    () => pageSummaryOf(draft, pageIndex),
    [draft.pageId, draft.pageType, draft.pagePath, draft.pageLabel, draft.parentCategoryLabel, pageIndex]
  )
  // What the bar at the bottom is about: «Каталог · Одяг · Кросівки → Каталог ·
  // над списком». One line, readable from the last field of the form.
  const scopeLine = [pageSummary?.label, selectedSlot?.name].filter(Boolean).join(' → ')
  // The banner's DERIVED state, so a period that ran out while the form was open
  // turns «Оновити на сайті» into «Опублікувати знову» by itself (see formModeOf).
  const mode = formModeOf(banner, now)
  const labels = actionLabels(mode)
  // Does the screen hold anything the database does not? The form saves on a
  // button, so everything typed after the last save exists only here — the mark
  // in the head and the warning before leaving say so instead of losing it.
  const dirty = useMemo(() => draftIsDirty(draft, banner), [draft, banner])

  // ── Nothing typed is lost by a mis-click ──────────────────────────────
  //
  // The draft lives in the database, not in the browser, so a closed tab is the
  // one way to lose what the owner just typed. The browser's own warning asks
  // before a reload or a closed tab, and the form asks once itself before a
  // deliberate exit — no hidden autosave, no second copy in localStorage.
  useEffect(() => {
    if (!dirty) return undefined
    const warn = (event) => {
      event.preventDefault()
      // Chrome needs the assignment; the text itself is the browser's own.
      event.returnValue = ''
      return ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  /** Leaving with unsaved changes asks first — twice «скасувати» is no fun. */
  const confirmLeave = useCallback(() => {
    if (!dirty) return true
    if (typeof window === 'undefined') return true
    return window.confirm('У формі є незбережені зміни — вони зникнуть. Вийти без збереження?')
  }, [dirty])

  // ── What still stands between this banner and the site ─────────────────
  //
  // The SAME validation the save and the server run, printed as a checklist
  // (bannerAds/BannerPublishGate.jsx). It is recomputed as the owner types, so
  // the strip answers «чому не публікується?» before the button is pressed —
  // and a banner that is ready says so in one line.
  const gate = useMemo(
    () =>
      publishChecklist(draft, {
        slots,
        settings,
        now,
        banners: allBanners,
        selfId: currentId,
        terms: options?.pricing?.terms || [],
      }),
    [draft, slots, settings, now, allBanners, currentId, options]
  )

  const save = async (publish) => {
    if (saving) return
    setError('')
    setNotice('')

    const check = problemsOf(draft, {
      slots,
      settings,
      publish,
      now: Date.now(),
      // The neighbours: a publish into a place that already draws somebody's
      // strip is not refused (a second advert queues behind the first), but it
      // is said out loud instead of failing silently on the page.
      banners: allBanners,
      selfId: currentId,
    })
    setErrors(check.errors || {})
    setWarnings(check.warnings || {})
    if (!check.ok) {
      setError(
        publish
          ? 'Банер ще не готовий до публікації — дивіться перелік під формою. Заповніть позначені поля або збережіть його чернеткою.'
          : 'Перевірте позначені поля — без них банер не збережеться.'
      )
      return
    }

    setSaving(true)
    try {
      const payload = payloadOf(draft)
      let row = null
      // The server withdrew a recorded verdict on this save: the banner was
      // «Готовий до публікації» and the edit took one of the eight facts away.
      let readyDropped = false
      // What the server recalculated from the new dates (resyncBannerSchedule):
      // the window it really stored, and whether the PAID period shortens it.
      let schedule = null
      if (currentId) {
        const answer = await editBanner(currentId, payload)
        row = answer?.banner || null
        readyDropped = Boolean(answer?.readyDropped)
        schedule = answer?.schedule || null
        if (publish && row) {
          const status = bannerStatus(row, Date.now())
          if (status !== 'active' && status !== 'scheduled') {
            const moved = await actOnBanner(currentId, 'publish')
            row = moved?.banner || row
          }
        }
      } else {
        const answer = await saveBanner({ ...payload, publish: Boolean(publish) })
        row = answer?.banner || null
        readyDropped = Boolean(answer?.readyDropped)
        if (row?.id) setCurrentId(String(row.id))
      }
      if (row) {
        setBanner(row)
        setDraft(draftFromBanner(row))
        setWarnings({})
        setErrors({})
      }
      const holder = row ? placeHolder(row, allBanners, { now: Date.now(), selfId: row.id }) : null
      const queued = holder && !bannerOutranks(row, holder) ? holder : null
      const clampNote = scheduleClampSentence(schedule)
      const sentence = readyDropped
        ? `${savedSentence(row, { queued })} Банер був «Готовий до публікації» — після цих змін умов бракує, тож стан повернуто в «Чернетку».`
        : savedSentence(row, { queued })
      // A period typed beyond the money is not an error — it is a plan the paid
      // window cuts short, and the owner reads that in the same breath as
      // «Збережено», not a week later when the banner stops by itself.
      const noticeText = clampNote ? `${sentence} ${clampNote}` : sentence
      setNotice(noticeText)
      refreshBanners()
      onSaved?.(row)
      // A banner that exists now has an address: the form names it, so a reload
      // (or a bookmark) keeps editing THIS draft instead of offering a second
      // blank one. The sentence about what was just saved travels with the
      // address, so the owner still reads «Чернетку збережено» after the move.
      if (!currentId && row?.id) {
        navigate(`${bannerAdsPath('banners', 'form')}?id=${encodeURIComponent(row.id)}`, {
          replace: true,
          state: { notice: noticeText },
        })
      }
    } catch (saveError) {
      setErrors(saveError?.fields || {})
      setError(String(saveError?.message || 'Не вдалося зберегти банер.'))
    } finally {
      setSaving(false)
    }
  }

  const resetDraft = () => {
    setDraft(banner ? draftFromBanner(banner) : emptyDraft())
    setErrors({})
    setWarnings({})
    setError('')
    setNotice('')
  }

  const pageError = messageOf(errors, 'pageId') || messageOf(errors, 'pageType')
  const slotError = messageOf(errors, 'slotKey')
  const imageError = messageOf(errors, 'imageUrl')
  // Only what the validator says about the FILE itself. Its remark about the
  // picture's proportion («Пропорція макета …») belongs to the upload field,
  // which prints it live from the same rule — printing both here would show the
  // owner the identical amber sentence twice.
  const imageWarning = messageOf(warnings, 'imageUrl')
  const refusals = problemsCount(errors)
  const busy = saving || loadingBanner || Boolean(optionsError)
  const untouched = draftIsEmpty(draft)

  return (
    <div className="min-w-0 space-y-2.5">
      {/* ── The head: what is being edited and how it stands right now ───── */}
      <header className="relative overflow-hidden rounded-xl border border-line-dark bg-gradient-to-br from-graphite via-graphite/60 to-dark px-3.5 py-3 pl-4 text-white sm:px-4 sm:pl-5">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-gold via-primary to-brass-deep"
        />
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className={EYEBROW}>Банерна реклама · Усі банери</p>
            <h2 className="mt-0.5 font-serif text-lg font-extrabold tracking-tight text-white sm:text-xl">
              {currentId ? 'Редагування банера' : 'Новий банер'}
            </h2>
            <p className="mt-0.5 max-w-2xl text-[11.5px] leading-snug text-pewter">
              Сторінка, місце, один файл — і банер на сайті. Розміри беруться з місця, строк показу
              сайт знімає сам.
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {/* Two facts about the screen itself: whether the typed values
                reached the database, and where the form ends. The mark is
                quiet — a change is normal, losing it is not. */}
            {dirty ? (
              <span
                title="У формі є зміни, яких ще немає в базі. Натисніть «Зберегти чернетку» або «Опублікувати»."
                className="inline-flex items-center gap-1 rounded-full border border-warn/50 bg-warn/15 px-2 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-champagne"
              >
                Є незбережені зміни
              </span>
            ) : banner ? (
              <span
                title="Форма збігається зі збереженим банером"
                className="inline-flex items-center gap-1 rounded-full border border-buy/40 bg-buy/15 px-2 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.1em] text-white/85"
              >
                Збережено
              </span>
            ) : null}
            <Link
              to={bannerAdsPath('banners', 'list')}
              onClick={(event) => {
                if (confirmLeave()) return
                event.preventDefault()
              }}
              className="text-[10px] font-semibold text-pewter transition-colors hover:text-champagne"
            >
              ← До списку банерів
            </Link>
          </div>
        </div>
      </header>

      {/* ── The state of this banner, changeable without leaving the form ──
          The same four moves and the same history the list offers, printed
          with the same vocabulary (bannerStatusActions) — one banner, one set
          of rules, wherever the owner happens to be standing. */}
      <BannerStateBar
        banner={banner}
        now={now}
        busyId={moving}
        disabled={saving}
        onMove={move}
        onHistory={() => setHistoryOpen(true)}
        onTick={checkClock}
        ticking={ticking}
        clock={clock}
      />

      {optionsError ? <p className={ERROR_TEXT}>{optionsError}</p> : null}
      {error ? <p className={ERROR_TEXT}>{error}</p> : null}
      {notice ? (
        <p className="rounded-lg border border-buy/40 bg-buy/15 px-2.5 py-1.5 text-[11px] font-semibold leading-snug text-white">
          {notice}
          {draft.pagePath && !draft.pagePath.includes('…') ? (
            <>
              {' '}
              <a
                href={draft.pagePath}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-champagne underline decoration-gold/50 underline-offset-2 hover:text-white"
              >
                Відкрити сторінку на сайті
              </a>
            </>
          ) : null}
          {/* The banner is saved — here is where it now lives: one row in the
              list, with its state, its moves and its history. The count is the
              server's own (`historyCount`), so «Історія змін · 4» is how many
              lines the log really holds after this save. */}
          {banner ? (
            <>
              {' '}
              <Link
                to={bannerAdsPath('banners', 'list')}
                className="font-bold text-champagne underline decoration-gold/50 underline-offset-2 hover:text-white"
              >
                Подивитися в списку
              </Link>
              {' · '}
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="font-bold text-champagne underline decoration-gold/50 underline-offset-2 hover:text-white"
              >
                Історія змін
                {Number(banner.historyCount) > 0 ? ` · ${banner.historyCount}` : ''}
              </button>
            </>
          ) : null}
        </p>
      ) : null}

      {/* ── Two columns on a laptop, one on a phone ─────────────────────── */}
      <div className="grid gap-2.5 lg:grid-cols-2">
        <div className="space-y-2.5">
          <BannerPagePicker
            pages={pages}
            page={selectedPage}
            onSelect={choosePage}
            error={pageError}
            disabled={saving}
          />
          {/* A banner stored before this form existed was bought for a whole KIND
              of page («type:listing»). It is not a page, so the picker cannot
              show it selected — but pretending nothing is chosen would scare the
              owner into re-picking. The line says exactly what it is. */}
          {!selectedPage && isFamilyPageId(draft.pageId) ? (
            <p className={NOTE_TEXT}>
              Цей банер оформлено на всі сторінки типу «{pageTypeLabel(draft.pageType)}». Оберіть
              конкретну сторінку вище, щоб звузити показ.
            </p>
          ) : null}
          {/* The page is stored, but the site no longer lists it — a renamed
              section, a category the catalogue withdrew. The banner keeps the
              name it was sold under, and the form says so in one sentence
              instead of presenting an empty field. */}
          {!selectedPage && pageSummary && !isFamilyPageId(draft.pageId) ? (
            <p className={WARN_TEXT}>
              Збережено сторінку «{pageSummary.label}»
              {pageSummary.path ? ` (${pageSummary.path})` : ''} — зараз її немає в списку сторінок
              сайту. Оберіть сторінку нижче, щоб банер мав де показуватися; збережена назва не
              загубиться.
            </p>
          ) : null}
          {/* The place field: only the chosen page's places, each row naming the
              page it belongs to and where on it the strip stands. `pageSummary` is
              the same name the page picker printed, so the two fields cannot
              disagree about what the banner was sold for. */}
          <BannerSlotPicker
            slots={slots}
            draft={draft}
            onSelect={chooseSlot}
            error={slotError}
            warning={messageOf(warnings, 'slotKey')}
            occupied={occupied}
            disabled={saving}
            pageSummary={pageSummary}
          />
        </div>

        <div className="space-y-2.5">
          {/* ── Крок 03: розмір місця ─────────────────────────────────── */}
          {/* The place's own numbers, read out and never typed: they are known
              the moment the place is chosen, so the advertiser can design the
              right picture before uploading anything. */}
          <BannerDevicePreview
            slot={selectedSlot}
            // The size the place owns, and the validator's own sentence when that
            // size was never set: the refusal belongs under the numbers it is
            // about, not in a bag at the top of the form.
            error={messageOf(errors, 'size')}
            warning={messageOf(warnings, 'size')}
          />

          <section className={PANEL}>
            <header className={PANEL_HEAD}>
              <div className="min-w-0">
                <p className={EYEBROW}>Крок 04 · Зображення</p>
                <h3 className={HEAD_TITLE}>Одне зображення</h3>
                <p className={HEAD_HINT}>
                  Той самий файл показується на комп’ютері, планшеті й телефоні — окремої мобільної
                  версії не потрібно.
                </p>
              </div>
            </header>
            <div className={PANEL_BODY}>
              <BannerImageUploadField
                value={{
                  url: draft.imageUrl,
                  width: draft.imageWidth,
                  height: draft.imageHeight,
                  filename: draft.imageFilename,
                }}
                onChange={applyImage}
                settings={settings}
                slot={selectedSlot}
                error={imageError}
                disabled={saving}
              />
              {imageWarning ? <p className={WARN_TEXT}>{imageWarning}</p> : null}
            </div>
          </section>

          {/* ── Крок 05: перегляд файлу на трьох екранах ──────────────── */}
          {/* Under the field that provides the file, because this band shows THE
              owner's own picture: three switches, one image, exact pixels. */}
          <BannerPreviewPanel
            slot={selectedSlot}
            image={{
              url: draft.imageUrl,
              width: draft.imageWidth,
              height: draft.imageHeight,
              filename: draft.imageFilename,
            }}
            title={draft.title}
          />
        </div>
      </div>

      {/* ── Крок 06 · 07: що це за банер і скільки він коштує ─────────────
          Two facts the owner states in words (name, link) beside the money the
          form only READS: base, campaign discount and total from the price list
          of «Ціни та знижки». Kept side by side because they answer one
          question — «що саме і за скільки я продаю». */}
      <div className="grid gap-2.5 lg:grid-cols-2">
        <BannerInfoFields
          draft={draft}
          setField={setField}
          errors={errors}
          saving={saving}
          pageSummary={pageSummary}
          slot={selectedSlot}
          sizeGuard={sizeGuard}
        />
        <BannerPricingBlock
          draft={draft}
          pricing={options?.pricing || null}
          now={now}
          setField={setField}
          saving={saving}
          error={messageOf(errors, 'price')}
        />
      </div>

      {/* ── Крок 08: строк показу ─────────────────────────────────────────
          The two moments are the period, and the period is what the price block
          above is priced by — which is why they sit under it, not beside it. The
          band prints the state those dates produce, read from the same function
          the site asks, so «а що буде після публікації?» is answered before the
          button is pressed. */}
      <BannerScheduleFields
        draft={draft}
        setField={setField}
        errors={errors}
        saving={saving}
        now={now}
        banner={banner}
      />

      {/* ── The gate: the eight facts a published banner stands on ────────
          Read from the same validation the save runs, so «чому не
          публікується?» is answered by the panel instead of by a red bar. When
          every fact is in place and the banner is still a draft, the strip
          offers «Позначити готовим» — the check written into the record, which
          puts nothing on the site (see bannerAds/BannerPublishGate.jsx). */}
      <BannerPublishGate
        checklist={gate}
        saving={saving}
        banner={banner}
        now={now}
        preparing={moving === 'prepare'}
        onPrepare={prepareReady}
      />

      {/* ── The bar: one place for the two decisions ──────────────────────
          On a phone the two decisions take a full row each — they are what the
          screen exists for, and a 320px thumb should not have to aim at half a
          button. From `sm:` up they sit in one line with the advice beside them. */}
      <footer className="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-line-dark bg-dark/95 px-3 py-2 shadow-lg shadow-black/40">
        <p className="min-w-0 flex-1 basis-full text-[10.5px] leading-snug text-pewter sm:basis-0">
          {refusals ? (
            <span className="font-bold text-champagne">
              Перевірте поля: {refusals} — позначені у формі.
            </span>
          ) : !gate.ready ? (
            // The gate's own words, in the bar: the last line the owner reads
            // before pressing a gold button should say what it will refuse —
            // and, just as important, whether the OTHER button still works.
            <span className="font-bold text-champagne">
              {gate.draftReady ? 'Чернетку зберегти можна. ' : 'Не збережеться, доки немає: '}
              {gate.draftReady
                ? `Для публікації бракує: ${gate.missing.join(', ')}.`
                : `${gate.draftMissing.join(', ')}.`}
            </span>
          ) : scopeLine ? (
            // What this banner is, in one line, while the owner is down among the
            // dates: the page it stands on and the place on it. It is the same
            // text the picker printed, read from the same index.
            <span className="block truncate">
              <span className="text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-pewter/80">
                Показ:{' '}
              </span>
              {pageSummary ? (
                <span className="font-bold text-champagne">{pageSummary.label}</span>
              ) : null}
              {pageSummary && selectedSlot ? (
                <span aria-hidden="true" className="mx-1 text-gold/70">
                  →
                </span>
              ) : null}
              {selectedSlot ? <span className="text-white/90">{selectedSlot.name}</span> : null}
            </span>
          ) : (
            labels.hint || 'Банер не показується на сайті, доки ви його не опублікуєте.'
          )}
        </p>

        <button
          type="button"
          onClick={() => {
            if (!confirmLeave()) return
            navigate(bannerAdsPath('banners', 'list'))
          }}
          className={`${BTN_GHOST} whitespace-nowrap`}
        >
          Скасувати
        </button>
        <button
          type="button"
          onClick={resetDraft}
          disabled={busy || untouched}
          className={`${BTN_DARK} whitespace-nowrap`}
          title="Повернути збережені значення"
        >
          Відновити
        </button>
        <button
          type="button"
          onClick={() => save(false)}
          disabled={busy}
          className={`${BTN_DARK} grow justify-center whitespace-nowrap sm:grow-0`}
        >
          <AdminIcon paths={ICONS.journal} className="h-3.5 w-3.5" />
          {saving ? 'Зберігаємо…' : labels.save}
        </button>
        <button
          type="button"
          onClick={() => save(true)}
          disabled={busy}
          className={`${BTN_GOLD} grow justify-center whitespace-nowrap sm:grow-0`}
        >
          <AdminIcon paths={ICONS.banners} className="h-3.5 w-3.5" />
          {saving ? 'Хвилинку…' : labels.publish}
        </button>
      </footer>

      {!options && !optionsError ? (
        <p className={NOTE_TEXT}>Читаємо рекламні місця сайту…</p>
      ) : null}

      {historyOpen && banner ? (
        <BannerHistoryDialog banner={banner} onClose={() => setHistoryOpen(false)} />
      ) : null}
    </div>
  )
}
