import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getLocationsByRegion } from '../../services/locationsApi.js'
import { useAuth } from '../../store/authStore.jsx'
import { useSiteTexts } from '../../store/siteTexts.jsx'
import {
  CONDITION_OPTIONS,
  CONTACT_METHOD_OPTIONS,
  CURRENCY_OPTIONS,
  DELIVERY_OPTIONS,
  LISTING_CATEGORIES,
  LISTING_DEAL_TYPES,
  PRICE_UNIT_OPTIONS,
  attrKey,
  defaultDealTypeFor,
  fieldsFor,
  subcategoriesFor,
} from '../../data/categoryFields.js'
import { DEAL_TYPES, DEAL_TYPE_KEY } from '../../data/dealTypes.js'
import { MAX_PHOTOS, checkPhotos, limitPhotos, photosLeft } from '../../lib/photoLimit.js'
import { normalizeImage } from '../../lib/media.js'
import {
  MAX_TITLE_LENGTH,
  checkDescription,
  checkTitle,
  listingCompletionSteps,
  validateListingForm,
} from '../../lib/listingValidation.js'
import Eyebrow from '../../components/ui/Eyebrow.jsx'
import usePublishFlow from '../promotion/usePublishFlow.js'
import PromotionOfferDialog from '../promotion/PromotionOfferDialog.jsx'
import { SellerIcon } from './SellerLayout.jsx'
import PhotoUploader, { VideoUploader } from './PhotoUploader.jsx'
import { money } from './sellerNav.js'
import {
  FieldError,
  FieldHint,
  FormBlock,
  FormSheet,
  RequiredMark,
  TEXTAREA_CLASS,
  INPUT_CLASS as inputClass,
  LABEL_CLASS as labelClass,
  SELECT_CLASS as selectClass,
} from './ListingFormField.jsx'
import {
  LISTING_FORM_BLOCKS,
  listingBlockDomId,
  scrollTargetForStep,
} from './listingFormOrder.js'

// The seller listing composer — structured after marketplace_listing_form_template_v2-8.html
// and harmonized with BoxAmazon's corporate-light design system and API contract.
//
// Everything saved stays 100% compatible with server.js:
//   • core fields: collection, name, price, country, city, description, condition,
//     quantity, delivery, bargaining, specs, images, video, inStock
//   • category & template attributes: flat `attr_<key>` keys copied by server.js
//     `listingAttributes()` so nothing is dropped and edits reload cleanly.

const toImageUrl = (item) => (typeof item === 'string' ? item : item?.url || '')

// The form is ONE continuous sheet: the shapes of a field, of the sheet and of
// its numbered blocks live in `ListingFormField.jsx`, the order of the blocks
// and the scroll map in `listingFormOrder.js`. This file keeps values,
// handlers and the rules the server shares with us — nothing decorative.
//
// `labelClass` / `inputClass` / `selectClass` are aliases on purpose: every
// field below already speaks those names, so the system is changed in one
// place instead of in thirty class strings.
const BLOCK = Object.fromEntries(LISTING_FORM_BLOCKS.map((block) => [block.id, block]))

const CURRENCY_SYMBOL = Object.fromEntries(CURRENCY_OPTIONS.map((c) => [c.value, c.symbol]))

export default function SellerProductForm({
  product = null,
  presetDealType = '',
  // The section the form starts on, when the door it came through knows it
  // (a quick action on the home page: «Здати в оренду» → realestate). Without
  // it the first section is the shop's default — the same behaviour as before.
  presetCollection = '',
  onSaved,
  onCancel,
}) {
  const editing = Boolean(product?.id)
  const { user, seller } = useAuth()
  const { t } = useSiteTexts()
  const formTopRef = useRef(null)

  // «Продаж / Оренда / Купівля» exist only in «Нерухомість», so a preset with
  // one of those three values IS a real-estate listing even when no section was
  // named. Any other preset («Обміняю», «Віддам безкоштовно»…) belongs to the
  // general list and keeps the nominated (or default) section.
  const dealIsRealEstate = DEAL_TYPES.some((deal) => deal.value === presetDealType)

  const initialCollection = editing
    ? product.collection || 'boxes'
    : presetCollection || (dealIsRealEstate ? 'realestate' : 'boxes')

  const makeInitialForm = () =>
    editing
      ? {
          collection: product.collection || 'boxes',
          subcategory: String(product[attrKey('subcategory')] || ''),
          name: product.name || '',
          price: String(product.price ?? ''),
          currency: String(product[attrKey('currency')] || 'UAH'),
          priceUnit: String(product[attrKey('priceUnit')] || PRICE_UNIT_OPTIONS[0]),
          country: product.country || '',
          city: product.city || '',
          district: String(product[attrKey('district')] || ''),
          description: product.description || '',
          condition: product.condition || 'new',
          quantity: String(product.quantity ?? 1),
          delivery: product.delivery || DELIVERY_OPTIONS[1],
          bargaining: product.bargaining !== false,
          exchange: product[attrKey('exchange')] === 'true',
          inStock: product.inStock !== false,
          contactName: String(
            product[attrKey('contactName')] || seller?.name || user?.name || ''
          ),
          contactPhone: String(
            product[attrKey('contactPhone')] || seller?.phone || user?.phone || ''
          ),
          contactEmail: String(product[attrKey('contactEmail')] || user?.email || ''),
          contactMethod: String(product[attrKey('contactMethod')] || CONTACT_METHOD_OPTIONS[0]),
          contactTelegram: String(product[attrKey('contactTelegram')] || ''),
          allowSiteMessages: product[attrKey('allowSiteMessages')] !== 'false',
          showPhone: product[attrKey('showPhone')] !== 'false',
          confirmTruth: true,
          confirmRules: true,
        }
      : {
          collection: initialCollection,
          subcategory: '',
          name: '',
          price: '',
          currency: 'UAH',
          priceUnit: PRICE_UNIT_OPTIONS[0],
          country: '',
          city: seller?.city || '',
          district: '',
          description: '',
          condition: 'new',
          quantity: '1',
          delivery: DELIVERY_OPTIONS[1],
          bargaining: true,
          exchange: false,
          inStock: true,
          contactName: seller?.name || user?.name || '',
          contactPhone: seller?.phone || user?.phone || '',
          contactEmail: user?.email || '',
          contactMethod: CONTACT_METHOD_OPTIONS[0],
          contactTelegram: '',
          allowSiteMessages: true,
          showPhone: true,
          confirmTruth: false,
          confirmRules: false,
        }

  const makeInitialAttributes = () => {
    const initial = {}
    if (editing) {
      for (const field of fieldsFor(product.collection || 'boxes')) {
        const value = product[attrKey(field.key)]
        if (value !== undefined && value !== null) initial[field.key] = String(value)
      }
      if (product[attrKey('brand')] && !initial.brand) {
        initial.brand = String(product[attrKey('brand')])
      }
      const modelVal = product[attrKey('model')] || product[attrKey('article')]
      if (modelVal && !initial.model) {
        initial.model = String(modelVal)
      }
      if (product[attrKey(DEAL_TYPE_KEY)] && !initial[DEAL_TYPE_KEY]) {
        initial[DEAL_TYPE_KEY] = String(product[attrKey(DEAL_TYPE_KEY)])
      }
    } else {
      initial[DEAL_TYPE_KEY] = presetDealType || defaultDealTypeFor(initialCollection)
    }
    return initial
  }

  const [form, setForm] = useState(makeInitialForm)
  const [attributes, setAttributes] = useState(makeInitialAttributes)

  const [specs, setSpecs] = useState(() =>
    editing && Array.isArray(product?.specs) ? product.specs.map(String) : []
  )
  const [images, setImages] = useState(() =>
    editing
      ? (Array.isArray(product?.images) ? product.images.map(toImageUrl) : []).filter(
          (url) => url && normalizeImage(url)?.type === 'image'
        )
      : []
  )
  const [videos, setVideos] = useState(() => {
    if (!editing) return []
    const saved = Array.isArray(product?.video) ? product.video.map(toImageUrl) : []
    const fromImages = (Array.isArray(product?.images) ? product.images.map(toImageUrl) : []).filter(
      (url) => url && normalizeImage(url)?.type === 'video'
    )
    return [...saved, ...fromImages].filter(Boolean).slice(0, 1)
  })

  const [regions, setRegions] = useState([])
  const [selectedRegion, setSelectedRegion] = useState(() =>
    editing ? String(product[attrKey('region')] || '') : ''
  )
  const [locationsLoading, setLocationsLoading] = useState(true)
  const [customCityMode, setCustomCityMode] = useState(false)

  const [linkDraft, setLinkDraft] = useState('')
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [showSpecs, setShowSpecs] = useState(() => editing && (product?.specs?.length || 0) > 0)

  const [uploading, setUploading] = useState(false)
  const [uploadingVideo, setUploadingVideo] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [checkSummary, setCheckSummary] = useState(null)

  // Публікація відкладена: хук тримає перевірені дані, відкриває вікно
  // «Бажаєте більше переглядів?» і створює оголошення рівно один раз — чи то
  // безкоштовно, чи то з VIP/ТОП (див. usePublishFlow.js). Тому `error`,
  // `needsPlan` і `saving` живуть там, а тут лише їхні імена.
  const flow = usePublishFlow({ editing, productId: product?.id || '', onSaved })
  const { error, needsPlan, publishing: saving, setError } = flow

  const categoryMeta = useMemo(
    () => LISTING_CATEGORIES.find((c) => c.value === form.collection) || LISTING_CATEGORIES[0],
    [form.collection]
  )
  const subcategoryGroups = useMemo(() => subcategoriesFor(form.collection), [form.collection])
  const categoryFields = useMemo(() => fieldsFor(form.collection), [form.collection])

  const isRealEstate = form.collection === 'realestate'
  const dealType = attributes[DEAL_TYPE_KEY] || ''
  const dealTypeOptions = useMemo(
    () => (isRealEstate ? DEAL_TYPES.map((d) => d.value) : LISTING_DEAL_TYPES),
    [isRealEstate]
  )

  // Cars has a dedicated `brand` <select> in CATEGORY_FIELDS; other categories
  // use Card 2's text inputs for `brand` and `model` without duplicating them below.
  const brandIsSelect = useMemo(
    () => categoryFields.some((f) => f.key === 'brand' && f.type === 'select'),
    [categoryFields]
  )

  const visibleCategoryFields = useMemo(
    () =>
      categoryFields.filter((field) => {
        if (field.key === DEAL_TYPE_KEY) return false
        if (field.key === 'model') return false
        if (field.key === 'brand' && !brandIsSelect) return false
        return true
      }),
    [categoryFields, brandIsSelect]
  )

  // Load Ukrainian regions & cities from db.json
  useEffect(() => {
    let cancelled = false
    setLocationsLoading(true)
    getLocationsByRegion()
      .then((data) => {
        if (cancelled) return
        setRegions(data)
        const currentCity = String(form.city || '').trim()
        if (currentCity) {
          const matched = data.find((group) =>
            group.cities.some((c) => c.city.toLowerCase() === currentCity.toLowerCase())
          )
          if (matched) {
            setSelectedRegion(matched.region)
            setCustomCityMode(false)
          } else {
            setCustomCityMode(true)
          }
        }
        setLocationsLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setCustomCityMode(true)
          setLocationsLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const regionCities = useMemo(
    () => regions.find((g) => g.region === selectedRegion)?.cities || [],
    [regions, selectedRegion]
  )

  // Live 4-step progress & readiness checklist
  const draftForValidation = useMemo(
    () => ({
      collection: form.collection,
      dealType,
      name: form.name,
      description: form.description,
      images,
      price: form.price,
      city: form.city,
      contactName: form.contactName,
      contactPhone: form.contactPhone,
      contactEmail: form.contactEmail,
      confirmTruth: form.confirmTruth,
      confirmRules: form.confirmRules,
    }),
    [form, dealType, images]
  )

  const completion = useMemo(
    () => listingCompletionSteps(draftForValidation),
    [draftForValidation]
  )

  // A block prints its own tick when the completion step it satisfies is done —
  // the same four steps the progress bar counts, so the two can never disagree.
  const stepDone = (stepKey) =>
    Boolean(stepKey) && Boolean(completion.steps.find((step) => step.key === stepKey)?.done)

  // Live moderation hints while typing title/description
  const titleHint = useMemo(() => {
    if (!form.name.trim()) return null
    const res = checkTitle(form.name)
    return res.ok ? null : res.reason
  }, [form.name])

  const descriptionHint = useMemo(() => {
    if (!form.description.trim()) return null
    const res = checkDescription(form.description)
    return res.ok ? null : res.reason
  }, [form.description])

  const set = (key) => (event) => {
    const value =
      event?.target?.type === 'checkbox'
        ? event.target.checked
        : event?.target
          ? event.target.value
          : event
    setForm((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setError('')
    setCheckSummary(null)
  }

  const setAttribute = (key) => (event) => {
    const value = event?.target ? event.target.value : event
    setAttributes((prev) => ({ ...prev, [key]: value }))
    setFieldErrors((prev) => {
      if (!prev[key]) return prev
      const next = { ...prev }
      delete next[key]
      return next
    })
    setError('')
    setCheckSummary(null)
  }

  function handleCategoryChange(nextCollection) {
    setForm((prev) => ({
      ...prev,
      collection: nextCollection,
      subcategory: '',
    }))
    setAttributes((prev) => {
      const nextDeal =
        nextCollection === 'realestate'
          ? DEAL_TYPES.some((d) => d.value === prev[DEAL_TYPE_KEY])
            ? prev[DEAL_TYPE_KEY]
            : 'Продаж'
          : prev[DEAL_TYPE_KEY] && LISTING_DEAL_TYPES.includes(prev[DEAL_TYPE_KEY])
            ? prev[DEAL_TYPE_KEY]
            : defaultDealTypeFor(nextCollection)
      return {
        ...prev,
        [DEAL_TYPE_KEY]: nextDeal,
      }
    })
    setError('')
    setCheckSummary(null)
  }

  // --- Photo URL helper ----------------------------------------------------
  function addLink() {
    const url = linkDraft.trim()
    if (!url) return
    if (!/^(https?:\/\/|\/uploads\/)/i.test(url)) {
      setError('Посилання має починатися з https:// або /uploads/')
      return
    }
    if (photosLeft(images.length) === 0) {
      setError(`В оголошенні вже ${MAX_PHOTOS} фото — видаліть одне, щоб додати нове`)
      return
    }
    setImages((prev) => limitPhotos([...prev, url]))
    setLinkDraft('')
    setError('')
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next.images
      return next
    })
  }

  // --- Specs helpers -------------------------------------------------------
  const setSpec = (index, value) =>
    setSpecs((prev) => prev.map((row, i) => (i === index ? value : row)))
  const addSpec = () => {
    setShowSpecs(true)
    setSpecs((prev) => [...prev, ''])
  }
  const removeSpec = (index) => setSpecs((prev) => prev.filter((_, i) => i !== index))
  const moveSpec = (index, direction) =>
    setSpecs((prev) => {
      const next = [...prev]
      const target = index + direction
      if (target < 0 || target >= next.length) return prev
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })

  // Every field of the sheet answers to a BLOCK, not to a card: `scrollToSection`
  // takes either a block id («price») or a completion step («details»), and
  // `scrollTargetForStep` translates the second into the first. Nothing is
  // stored in a ref map any more — the block's DOM id is the anchor, so the
  // progress bar, the error map and the checklist scroll to the same place.
  function scrollToSection(target) {
    const id = LISTING_FORM_BLOCKS.some((block) => block.id === target)
      ? target
      : scrollTargetForStep(target)
    const el = document.getElementById(listingBlockDomId(id))
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function runValidation() {
    const result = validateListingForm({
      ...draftForValidation,
      requireConfirmations: true,
    })
    setFieldErrors(result.errors)
    if (!result.ok) {
      setError(result.firstError)
      setCheckSummary(null)
      const firstKey = Object.keys(result.errors)[0]
      if (firstKey === 'collection' || firstKey === 'dealType') scrollToSection('category')
      else if (firstKey === 'name' || firstKey === 'description') scrollToSection('content')
      else if (firstKey === 'images') scrollToSection('media')
      else if (firstKey === 'price') scrollToSection('price')
      else if (firstKey === 'city') scrollToSection('location')
      else if (['contactName', 'contactPhone', 'contactEmail'].includes(firstKey)) {
        scrollToSection('contacts')
      } else scrollToSection('publish')
      return false
    }
    return true
  }

  function handleCheckPreview() {
    const ok = runValidation()
    if (!ok) return
    setError('')
    setCheckSummary({
      name: form.name.trim(),
      category: categoryMeta.label,
      subcategory: form.subcategory || 'Не вказано',
      dealType: dealType || 'Продам',
      price: `${Math.round(Number(form.price) || 0).toLocaleString('uk-UA')} ${
        CURRENCY_SYMBOL[form.currency] || '₴'
      }`,
      city: form.city.trim(),
      photos: images.length,
      hasVideo: videos.length > 0,
      contactMethod: form.contactMethod,
    })
    scrollToSection('publish')
  }

  function handleReset() {
    setForm(makeInitialForm())
    setAttributes(makeInitialAttributes())
    setSpecs([])
    setImages([])
    setVideos([])
    setFieldErrors({})
    setError('')
    setCheckSummary(null)
    formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function onSubmit(event) {
    event.preventDefault()
    if (!runValidation()) return

    const photos = checkPhotos(images)
    if (!photos.ok) {
      setFieldErrors((prev) => ({ ...prev, images: photos.reason }))
      setError(photos.reason)
      scrollToSection('media')
      return
    }

    const payload = {
      collection: form.collection,
      name: form.name.trim(),
      price: Number(form.price),
      country: form.country.trim(),
      city: form.city.trim(),
      description: form.description.trim(),
      condition: form.condition,
      quantity: Math.max(1, Math.floor(Number(form.quantity) || 1)),
      delivery: form.delivery.trim(),
      bargaining: form.bargaining,
      specs: specs.map((row) => row.trim()).filter(Boolean),
      images: limitPhotos(images),
      video: videos,
      inStock: form.inStock,
    }

    // Category-specific schema attributes
    for (const field of categoryFields) {
      const value = String(attributes[field.key] ?? '').trim()
      if (value) payload[attrKey(field.key)] = value
    }

    // Subcategory, brand & model/article, dealType, pricing, location & contact metadata
    if (form.subcategory.trim()) payload[attrKey('subcategory')] = form.subcategory.trim()
    if (dealType) payload[attrKey(DEAL_TYPE_KEY)] = dealType

    const brandVal = String(attributes.brand || '').trim()
    if (brandVal) payload[attrKey('brand')] = brandVal

    const modelVal = String(attributes.model || '').trim()
    if (modelVal) {
      if (categoryFields.some((f) => f.key === 'model')) {
        payload[attrKey('model')] = modelVal
      } else {
        payload[attrKey('article')] = modelVal
        payload[attrKey('model')] = modelVal
      }
    }

    if (form.currency) payload[attrKey('currency')] = form.currency
    if (form.priceUnit) payload[attrKey('priceUnit')] = form.priceUnit
    if (form.exchange) payload[attrKey('exchange')] = 'true'
    if (selectedRegion) payload[attrKey('region')] = selectedRegion
    if (form.district.trim()) payload[attrKey('district')] = form.district.trim()

    if (form.contactName.trim()) payload[attrKey('contactName')] = form.contactName.trim()
    if (form.contactPhone.trim()) payload[attrKey('contactPhone')] = form.contactPhone.trim()
    if (form.contactEmail.trim()) payload[attrKey('contactEmail')] = form.contactEmail.trim()
    if (form.contactMethod) payload[attrKey('contactMethod')] = form.contactMethod
    if (form.contactTelegram.trim()) {
      payload[attrKey('contactTelegram')] = form.contactTelegram.trim()
    }
    payload[attrKey('allowSiteMessages')] = String(Boolean(form.allowSiteMessages))
    payload[attrKey('showPhone')] = String(Boolean(form.showPhone))

    // Ще нічого не створено: спершу питання «звичайно чи з VIP/ТОП». Хук
    // збереже саме ці дані — і лише тоді, коли продавець вирішить.
    await flow.submit(payload)
  }

  const currencySymbol = CURRENCY_SYMBOL[form.currency] || '₴'
  const numericPrice = Number(form.price)
  const previewPriceText =
    Number.isFinite(numericPrice) && numericPrice > 0
      ? `${Math.round(numericPrice).toLocaleString('uk-UA')} ${currencySymbol}`
      : 'Ціна за домовленістю'

  const allDone = completion.completed === completion.total

  return (
    <div ref={formTopRef} className="mx-auto w-full max-w-narrow scroll-mt-24">
      {/* Голова форми: рубрика → назва → один рядок пояснення → один рядок
          готовності. Жодної картки й жодного порожнього відступу — щільність
          дає волосяна лінія під блоком. */}
      <div className="border-b border-line pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Eyebrow rule>
              {editing ? 'Оголошення · редагування' : 'Оголошення · нова публікація'}
            </Eyebrow>
            <h2 className="mt-1.5 font-serif text-xl font-extrabold text-text sm:text-2xl">
              {editing ? 'Редагувати оголошення' : 'Створити оголошення'}
            </h2>
            <p className="mt-1 font-sans text-[12.5px] leading-snug text-text-muted">
              {editing
                ? 'Оновіть фото, ціну чи опис — після збереження картка знову пройде перевірку.'
                : `Розміщення на ${t('brand.name', 'сайті')} безкоштовне. Заповніть поля по порядку — обов’язкові позначені *`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 rounded-lg border border-line px-3 py-1.5 font-sans text-[12px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-primary"
          >
            Закрити
          </button>
        </div>

        {/* Чотири кроки готовності: тонка смуга, а не окрема панель. */}
        <div className="mt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-text-muted">
              Готовність
            </span>
            <span
              className={`font-sans text-[11px] font-bold tabular-nums ${
                allDone ? 'text-buy' : 'text-primary'
              }`}
            >
              {completion.completed} / {completion.total} · {completion.percent}%
            </span>
          </div>
          <div
            className="mt-1.5 flex gap-1.5"
            role="progressbar"
            aria-valuenow={completion.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Заповнення форми"
          >
            {completion.steps.map((step) => (
              <button
                key={step.key}
                type="button"
                title={step.label}
                aria-label={step.label}
                onClick={() => scrollToSection(step.key)}
                className={`h-1 flex-1 rounded-full transition-colors duration-300 ${
                  step.done ? (allDone ? 'bg-buy' : 'bg-primary') : 'bg-line hover:bg-primary/30'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ОДНА форма: суцільний аркуш, блоки розділені волосяною лінією. */}
      <form onSubmit={onSubmit} noValidate className="mt-3">
        <FormSheet>
          {/* 01 Категорія та тип */}
          <FormBlock block={BLOCK.category} done={stepDone(BLOCK.category.step)}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="listing-category" className={labelClass}>
                  Що публікуєте?
                  <RequiredMark />
                </label>
                <select
                  id="listing-category"
                  value={form.collection}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  required
                  className={selectClass}
                >
                  {LISTING_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label} — {cat.hint}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.collection} />
              </div>

              <div>
                <label htmlFor="listing-deal-type" className={labelClass}>
                  Тип оголошення
                  <RequiredMark />
                </label>
                <select
                  id="listing-deal-type"
                  value={dealType}
                  onChange={setAttribute(DEAL_TYPE_KEY)}
                  required
                  className={selectClass}
                >
                  <option value="">Оберіть</option>
                  {dealTypeOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <FieldError message={fieldErrors.dealType} />
              </div>

              <div>
                <label htmlFor="listing-subcategory" className={labelClass}>
                  Підкатегорія
                </label>
                <select
                  id="listing-subcategory"
                  value={form.subcategory}
                  onChange={set('subcategory')}
                  className={selectClass}
                >
                  <option value="">Оберіть підкатегорію</option>
                  {Object.entries(subcategoryGroups).map(([group, items]) => (
                    <optgroup key={group} label={group}>
                      {items.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="listing-condition" className={labelClass}>
                  Стан
                </label>
                <select
                  id="listing-condition"
                  value={form.condition}
                  onChange={set('condition')}
                  className={selectClass}
                >
                  {CONDITION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {isRealEstate && dealType && (
              <p className="mt-3 rounded-lg border border-buy/25 bg-buy/[0.05] px-3 py-2 font-sans text-[11.5px] leading-snug text-buy">
                <span className="font-bold">{dealType}:</span>{' '}
                {DEAL_TYPES.find((d) => d.value === dealType)?.hint ||
                  'Покупці зможуть відфільтрувати це оголошення за типом угоди в каталозі.'}
              </p>
            )}
          </FormBlock>

          {/* 02 Назва та опис + параметри категорії */}
          <FormBlock block={BLOCK.content} done={stepDone(BLOCK.content.step)}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="listing-name" className={labelClass}>
                    Назва оголошення
                    <RequiredMark />
                  </label>
                  <span className="font-sans text-[11px] tabular-nums text-text-muted">
                    {form.name.length}/{MAX_TITLE_LENGTH}
                  </span>
                </div>
                <input
                  id="listing-name"
                  value={form.name}
                  onChange={set('name')}
                  maxLength={MAX_TITLE_LENGTH}
                  required
                  placeholder="Наприклад: Мікс-бокс електроніки A/B або Дитячий візок 2 в 1"
                  className={inputClass}
                />
                <FieldError message={fieldErrors.name || titleHint} />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="listing-description" className={labelClass}>
                    Детальний опис
                    <RequiredMark />
                  </label>
                  <span className="font-sans text-[11px] tabular-nums text-text-muted">
                    {form.description.trim().length} симв. (мін. 20)
                  </span>
                </div>
                <textarea
                  id="listing-description"
                  value={form.description}
                  onChange={set('description')}
                  rows={5}
                  required
                  placeholder="Опишіть характеристики, переваги, комплектацію, недоліки, причину продажу або умови роботи/послуги. Не додавайте номер телефону в опис — для цього є окреме поле."
                  className={TEXTAREA_CLASS}
                />
                <FieldError message={fieldErrors.description || descriptionHint} />
              </div>

              {!brandIsSelect && (
                <div>
                  <label htmlFor="listing-brand" className={labelClass}>
                    Бренд / виробник
                  </label>
                  <input
                    id="listing-brand"
                    value={attributes.brand || ''}
                    onChange={setAttribute('brand')}
                    placeholder="Наприклад, Samsung, Nike, Bosch"
                    className={inputClass}
                  />
                </div>
              )}

              <div className={brandIsSelect ? 'sm:col-span-2' : ''}>
                <label htmlFor="listing-model" className={labelClass}>
                  Модель / артикул
                </label>
                <input
                  id="listing-model"
                  value={attributes.model || ''}
                  onChange={setAttribute('model')}
                  placeholder="Якщо є"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Параметри розділу — підгрупа всередині того самого блоку */}
            {visibleCategoryFields.length > 0 && (
              <div className="mt-4 border-t border-line pt-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-sans text-[10px] font-bold uppercase tracking-[0.12em] text-primary">
                    Параметри розділу · {categoryMeta.label}
                  </span>
                  <span className="font-sans text-[10px] text-text-muted">
                    Допомагають покупцям у фільтрах
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {visibleCategoryFields.map((field) => (
                    <div key={field.key}>
                      <label htmlFor={`attr-${field.key}`} className={labelClass}>
                        {field.label}
                        {field.unit ? `, ${field.unit}` : ''}
                      </label>
                      {field.type === 'select' ? (
                        <select
                          id={`attr-${field.key}`}
                          value={attributes[field.key] || ''}
                          onChange={setAttribute(field.key)}
                          className={selectClass}
                        >
                          <option value="">Оберіть</option>
                          {field.options.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          id={`attr-${field.key}`}
                          type={field.type === 'number' ? 'number' : 'text'}
                          min={field.type === 'number' ? '0' : undefined}
                          step={field.type === 'number' ? 'any' : undefined}
                          value={attributes[field.key] || ''}
                          onChange={setAttribute(field.key)}
                          placeholder={field.placeholder || 'Введіть значення'}
                          className={inputClass}
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Додаткові рядки «Назва: значення» */}
            <div className="mt-4 border-t border-line pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-sans text-[11px] font-bold uppercase tracking-[0.12em] text-text-muted">
                    Додаткові характеристики
                  </span>
                  <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">
                    Необов’язково — формат «Назва: значення», наприклад «Вага: 12 кг»
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addSpec}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-bg/60 px-2.5 py-1.5 font-sans text-[11px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary"
                >
                  <SellerIcon name="plus" size={12} />
                  Додати рядок
                </button>
              </div>

              {(showSpecs || specs.length > 0) && specs.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {specs.map((row, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <input
                        value={row}
                        onChange={(event) => setSpec(index, event.target.value)}
                        placeholder="Вага: 12 кг"
                        className={`${inputClass} mt-0 flex-1`}
                      />
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveSpec(index, -1)}
                          disabled={index === 0}
                          aria-label="Вище"
                          className="grid h-9 w-9 place-items-center rounded-lg border border-line text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSpec(index, 1)}
                          disabled={index === specs.length - 1}
                          aria-label="Нижче"
                          className="grid h-9 w-9 place-items-center rounded-lg border border-line text-text-muted transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-40"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => removeSpec(index)}
                          aria-label="Видалити рядок"
                          className="grid h-9 w-9 place-items-center rounded-lg border border-line text-text-muted transition-colors hover:border-sold/50 hover:text-sold"
                        >
                          <SellerIcon name="trash" size={14} />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </FormBlock>

          {/* 03 Фото та відео */}
          <FormBlock block={BLOCK.media} done={stepDone(BLOCK.media.step)}>
            <div className="space-y-4">
              <div>
                <PhotoUploader
                  images={images}
                  onChange={(next) => {
                    setImages(next)
                    setFieldErrors((prev) => {
                      if (!prev.images) return prev
                      const copy = { ...prev }
                      delete copy.images
                      return copy
                    })
                  }}
                  onBusyChange={setUploading}
                />
                <FieldError message={fieldErrors.images} />

                <div className="mt-2">
                  {!showLinkInput ? (
                    <button
                      type="button"
                      onClick={() => setShowLinkInput(true)}
                      className="font-sans text-[11px] font-bold text-primary hover:underline"
                    >
                      + Додати фото за посиланням
                    </button>
                  ) : (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={linkDraft}
                        onChange={(event) => setLinkDraft(event.target.value)}
                        placeholder="https://... або /uploads/..."
                        className={`${inputClass} flex-1`}
                      />
                      <button
                        type="button"
                        onClick={addLink}
                        disabled={photosLeft(images.length) === 0}
                        className="rounded-lg border border-line px-3 py-2 font-sans text-[12px] font-bold text-text transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Додати
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <VideoUploader
                  videos={videos}
                  onChange={setVideos}
                  onBusyChange={setUploadingVideo}
                />
              </div>
            </div>

            <FieldHint className="mt-3">
              Перше фото — головне в каталозі. Відео до 60 секунд покупець переглядає прямо на
              сторінці оголошення.
            </FieldHint>
          </FormBlock>

          {/* 04 Ціна та умови */}
          <FormBlock block={BLOCK.price} done={stepDone(BLOCK.price.step)}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="listing-price" className={labelClass}>
                  Ціна
                  <RequiredMark />
                </label>
                <input
                  id="listing-price"
                  type="number"
                  min="1"
                  step="any"
                  inputMode="numeric"
                  value={form.price}
                  onChange={set('price')}
                  placeholder="4500"
                  required
                  className={inputClass}
                />
                {Number(form.price) > 0 && (
                  <p className="mt-1 font-sans text-[11px] font-semibold text-price">
                    Покупець побачить: {Math.round(Number(form.price)).toLocaleString('uk-UA')}{' '}
                    {currencySymbol}
                    {form.currency === 'UAH' ? '' : ` (${money(form.price)})`}
                  </p>
                )}
                <FieldError message={fieldErrors.price} />
              </div>

              <div>
                <label htmlFor="listing-currency" className={labelClass}>
                  Валюта
                </label>
                <select
                  id="listing-currency"
                  value={form.currency}
                  onChange={set('currency')}
                  className={selectClass}
                >
                  {CURRENCY_OPTIONS.map((curr) => (
                    <option key={curr.value} value={curr.value}>
                      {curr.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="listing-price-unit" className={labelClass}>
                  Ціна за
                </label>
                <select
                  id="listing-price-unit"
                  value={form.priceUnit}
                  onChange={set('priceUnit')}
                  className={selectClass}
                >
                  {PRICE_UNIT_OPTIONS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="listing-quantity" className={labelClass}>
                  Кількість, шт.
                </label>
                <input
                  id="listing-quantity"
                  type="number"
                  min="1"
                  inputMode="numeric"
                  value={form.quantity}
                  onChange={set('quantity')}
                  placeholder="1"
                  className={inputClass}
                />
              </div>

              <div className="sm:col-span-2">
                <span className={labelClass}>Наявність та умови</span>
                <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-[14px] font-medium text-text">
                    <input
                      type="checkbox"
                      checked={form.bargaining}
                      onChange={set('bargaining')}
                      className="h-4 w-4 rounded border-line accent-primary"
                    />
                    Можливий торг
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-[14px] font-medium text-text">
                    <input
                      type="checkbox"
                      checked={form.exchange}
                      onChange={set('exchange')}
                      className="h-4 w-4 rounded border-line accent-primary"
                    />
                    Можливий обмін
                  </label>
                  <div className="flex items-center gap-1.5 sm:ml-auto">
                    {[
                      { value: true, label: 'В наявності' },
                      { value: false, label: 'Продано' },
                    ].map((opt) => {
                      const active = form.inStock === opt.value
                      return (
                        <button
                          key={String(opt.value)}
                          type="button"
                          onClick={() => setForm((prev) => ({ ...prev, inStock: opt.value }))}
                          className={`rounded-lg border px-3 py-1.5 font-sans text-xs font-bold transition-all ${
                            active
                              ? opt.value
                                ? 'border-buy/50 bg-buy/10 text-buy'
                                : 'border-sold/50 bg-sold/10 text-sold'
                              : 'border-line bg-surface text-text-muted hover:border-primary/40'
                          }`}
                        >
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          </FormBlock>

          {/* 05 Місце та доставка */}
          <FormBlock block={BLOCK.location}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="listing-region" className={labelClass}>
                  Область
                </label>
                <select
                  id="listing-region"
                  value={selectedRegion}
                  onChange={(e) => {
                    setSelectedRegion(e.target.value)
                    setCustomCityMode(false)
                    setForm((prev) => ({ ...prev, city: '' }))
                  }}
                  disabled={locationsLoading}
                  className={selectClass}
                >
                  <option value="">
                    {locationsLoading ? 'Завантаження…' : '— Оберіть область —'}
                  </option>
                  {regions.map((group) => (
                    <option key={group.region} value={group.region}>
                      {group.region}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="listing-city" className={labelClass}>
                    Місто / населений пункт
                    <RequiredMark />
                  </label>
                  {regions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCustomCityMode((v) => !v)}
                      className="font-sans text-[11px] font-semibold text-primary hover:underline"
                    >
                      {customCityMode ? 'Обрати зі списку' : 'Ввести вручну'}
                    </button>
                  )}
                </div>
                {customCityMode || regions.length === 0 ? (
                  <input
                    id="listing-city"
                    value={form.city}
                    onChange={set('city')}
                    required
                    placeholder="Вкажіть населений пункт"
                    className={inputClass}
                  />
                ) : (
                  <select
                    id="listing-city"
                    value={form.city}
                    onChange={set('city')}
                    disabled={!selectedRegion || locationsLoading}
                    required
                    className={selectClass}
                  >
                    <option value="">
                      {!selectedRegion ? '— Спочатку оберіть область —' : '— Оберіть місто —'}
                    </option>
                    {regionCities.map((c) => (
                      <option key={c.id} value={c.city}>
                        {c.city}
                      </option>
                    ))}
                  </select>
                )}
                <FieldError message={fieldErrors.city} />
              </div>

              <div>
                <label htmlFor="listing-district" className={labelClass}>
                  Район / мікрорайон
                </label>
                <input
                  id="listing-district"
                  value={form.district}
                  onChange={set('district')}
                  placeholder="Необов’язково"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="listing-delivery" className={labelClass}>
                  Доставка
                </label>
                <select
                  id="listing-delivery"
                  value={
                    DELIVERY_OPTIONS.includes(form.delivery) ? form.delivery : DELIVERY_OPTIONS[1]
                  }
                  onChange={set('delivery')}
                  className={selectClass}
                >
                  {DELIVERY_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="listing-country" className={labelClass}>
                  Країна походження товару
                </label>
                <input
                  id="listing-country"
                  value={form.country}
                  onChange={set('country')}
                  placeholder="Наприклад: Німеччина, США, Чехія, Україна (необов’язково)"
                  className={inputClass}
                />
              </div>
            </div>
          </FormBlock>

          {/* 06 Контакти */}
          <FormBlock block={BLOCK.contacts}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="listing-contact-name" className={labelClass}>
                  Ім’я / назва компанії
                  <RequiredMark />
                </label>
                <input
                  id="listing-contact-name"
                  value={form.contactName}
                  onChange={set('contactName')}
                  required
                  placeholder="Як до вас звертатися"
                  className={inputClass}
                />
                <FieldError message={fieldErrors.contactName} />
              </div>

              <div>
                <label htmlFor="listing-contact-phone" className={labelClass}>
                  Номер телефону
                  <RequiredMark />
                </label>
                <input
                  id="listing-contact-phone"
                  type="tel"
                  value={form.contactPhone}
                  onChange={set('contactPhone')}
                  required
                  placeholder="+380 __ ___ __ __"
                  className={inputClass}
                />
                <FieldError message={fieldErrors.contactPhone} />
              </div>

              <div>
                <label htmlFor="listing-contact-email" className={labelClass}>
                  Email
                </label>
                <input
                  id="listing-contact-email"
                  type="email"
                  value={form.contactEmail}
                  onChange={set('contactEmail')}
                  placeholder="name@example.com"
                  className={inputClass}
                />
                <FieldError message={fieldErrors.contactEmail} />
              </div>

              <div>
                <label htmlFor="listing-contact-method" className={labelClass}>
                  Зручний спосіб зв’язку
                </label>
                <select
                  id="listing-contact-method"
                  value={form.contactMethod}
                  onChange={set('contactMethod')}
                  className={selectClass}
                >
                  {CONTACT_METHOD_OPTIONS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </div>

              {form.contactMethod === 'Telegram' && (
                <div className="sm:col-span-2">
                  <label htmlFor="listing-contact-telegram" className={labelClass}>
                    Telegram (@username)
                  </label>
                  <input
                    id="listing-contact-telegram"
                    value={form.contactTelegram}
                    onChange={set('contactTelegram')}
                    placeholder="@username"
                    className={inputClass}
                  />
                </div>
              )}

              <div className="sm:col-span-2 flex flex-wrap gap-x-5 gap-y-2.5 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-[14px] font-medium text-text">
                  <input
                    type="checkbox"
                    checked={form.allowSiteMessages}
                    onChange={set('allowSiteMessages')}
                    className="h-4 w-4 rounded border-line accent-primary"
                  />
                  Дозволити повідомлення на сайті
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 font-sans text-[14px] font-medium text-text">
                  <input
                    type="checkbox"
                    checked={form.showPhone}
                    onChange={set('showPhone')}
                    className="h-4 w-4 rounded border-line accent-primary"
                  />
                  Показувати телефон в оголошенні
                </label>
              </div>
            </div>
          </FormBlock>

          {/* 07 Перевірка та публікація */}
          <FormBlock block={BLOCK.publish}>
            <div className="space-y-2">
              <label className="flex cursor-pointer items-start gap-2.5 font-sans text-[14px] font-medium text-text">
                <input
                  type="checkbox"
                  checked={form.confirmTruth}
                  onChange={set('confirmTruth')}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-primary"
                />
                <span>
                  Підтверджую, що інформація правдива та маю право публікувати це оголошення
                </span>
              </label>
              <FieldError message={fieldErrors.confirmTruth} />

              <label className="flex cursor-pointer items-start gap-2.5 font-sans text-[14px] font-medium text-text">
                <input
                  type="checkbox"
                  checked={form.confirmRules}
                  onChange={set('confirmRules')}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-primary"
                />
                <span>Погоджуюся з правилами платформи та політикою конфіденційності</span>
              </label>
              <FieldError message={fieldErrors.confirmRules} />
            </div>

            {checkSummary && (
              <div className="mt-3 rounded-lg border border-buy/30 bg-buy/[0.06] px-3 py-2.5 font-sans text-[12px] text-text">
                <p className="font-bold text-buy">
                  Попередня перевірка пройдена — усе готово до публікації
                </p>
                <dl className="mt-2 grid gap-1 sm:grid-cols-2">
                  <div>
                    <dt className="inline text-text-muted">Назва: </dt>
                    <dd className="inline font-semibold">{checkSummary.name}</dd>
                  </div>
                  <div>
                    <dt className="inline text-text-muted">Розділ: </dt>
                    <dd className="inline font-semibold">
                      {checkSummary.category} · {checkSummary.dealType}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-text-muted">Ціна: </dt>
                    <dd className="inline font-semibold text-price">{checkSummary.price}</dd>
                  </div>
                  <div>
                    <dt className="inline text-text-muted">Місто: </dt>
                    <dd className="inline font-semibold">{checkSummary.city}</dd>
                  </div>
                  <div>
                    <dt className="inline text-text-muted">Медіа: </dt>
                    <dd className="inline font-semibold">
                      {checkSummary.photos} фото
                      {checkSummary.hasVideo ? ' + 1 відео' : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-text-muted">Зв’язок: </dt>
                    <dd className="inline font-semibold">{checkSummary.contactMethod}</dd>
                  </div>
                </dl>
              </div>
            )}

          </FormBlock>
        </FormSheet>

        {/* Панель публікації. На телефоні вона стоїть у потоці під формою (нижче
            екрана вже є нижня панель сайту), від `sm` прилипає до низу — головна
            дія завжди під рукою, поки заповнюється довгий аркуш. */}
        <div className="mt-3 rounded-xl border border-line bg-surface/95 px-3 py-2.5 backdrop-blur-sm sm:sticky sm:bottom-0 sm:z-20">
          {/* Підтвердження публікації. Кабінет після збереження перемикає
              вкладку й показує власне повідомлення, але форма не має мовчати,
              якщо лишається на екрані. */}
          {flow.notice && (
            <div className="mb-2 rounded-lg border border-buy/30 bg-buy/[0.07] px-3 py-2">
              <p role="status" className="font-sans text-[12px] font-bold text-buy">
                Оголошення опубліковано
              </p>
              <p className="mt-0.5 font-sans text-[11px] leading-snug text-text-muted">
                {flow.deferredPromotion
                  ? `«${flow.notice.name}» надіслано на перевірку. VIP чи ТОП можна купити після схвалення — у «Моїх оголошеннях».`
                  : `«${flow.notice.name}» уже у ваших оголошеннях. VIP чи ТОП можна купити пізніше.`}
              </p>
            </div>
          )}

          {error && (
            <div className="mb-2 rounded-lg border border-danger/30 bg-danger/[0.07] px-3 py-2">
              <p role="alert" className="font-sans text-[12px] font-semibold text-danger">
                {error}
              </p>
              {needsPlan && (
                <div className="mt-2 flex flex-col gap-2 border-t border-danger/20 pt-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="font-sans text-[11px] leading-snug text-text-muted">
                    Тариф активується після підтвердження оплати. Потім поверніться сюди — і
                    опублікуйте оголошення (форму доведеться заповнити заново).
                  </p>
                  <Link
                    to="/tariffs"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 font-sans text-[12px] font-bold text-white transition-all duration-200 hover:brightness-110 active:scale-[0.98]"
                  >
                    Обрати тариф
                  </Link>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="min-w-0 truncate font-sans text-[11px] leading-snug text-text-muted">
              <span className="font-bold text-text">{form.name.trim() || 'Без назви'}</span>
              {' · '}
              <span className="tabular-nums text-price">{previewPriceText}</span>
              {' · '}
              {images.length > 0 ? `${images.length} фото` : 'без фото'}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={editing ? onCancel : handleReset}
                className="rounded-lg border border-line px-2.5 py-2 font-sans text-[11.5px] font-bold text-text-muted transition-colors hover:border-primary/40 hover:text-text"
              >
                {editing ? 'Скасувати' : 'Очистити'}
              </button>
              <button
                type="button"
                onClick={handleCheckPreview}
                className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-2 font-sans text-[11.5px] font-bold text-primary transition-colors hover:bg-primary/15"
              >
                Перевірити
              </button>
              <button
                type="submit"
                disabled={saving || uploading || uploadingVideo}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-buy px-3.5 py-2 font-sans text-[12.5px] font-bold text-white transition-all duration-200 hover:bg-buy-dark active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
              >
                {saving ? 'Зберігаємо…' : editing ? 'Зберегти зміни' : 'Опублікувати'}
                {!saving && !editing ? <span aria-hidden="true">→</span> : null}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Вікно просування стоїть ПОЗА <form>: у ньому свої кнопки, і жодна з
          них не мусить випадково надіслати форму. Поки воно відкрите,
          оголошення не створене — «Опублікувати» лише відкриває його. */}
      <PromotionOfferDialog
        open={flow.offerOpen}
        listing={{ name: form.name.trim(), price: previewPriceText }}
        publishing={saving}
        onClose={flow.publishFree}
        onFree={flow.publishFree}
        onChoose={flow.choosePromotion}
      />
    </div>
  )
}

