import { PRODUCT_BANNER_SIZES, PRODUCT_BANNER_STATUS_LABELS } from '../../lib/productBanner.js'
import StatusChip, { resolveTone } from '../../components/ui/StatusChip.jsx'

// THE LIVE PREVIEW OF THE «ТОВ-БАННЕР» PLACE.
//
// The place has two shapes, so the preview shows both — on one screen, one above
// the other — before anything is published: the wide strip the way a computer
// will print it and the block the way a phone will. There is no «save and then
// look at the site»: what this frame shows is exactly what the listing page
// renders, because both read the same picture and the same link.
//
// ONE PICTURE IS ENOUGH, AND NOTHING IS CROPPED. The phone shape is drawn with
// `object-contain`, exactly like the place itself
// (src/components/ads/ProductBannerSlot.jsx): a wide creative that has no phone
// file is fitted whole into the block and shows air above and below it instead of
// losing its edges. A second phone picture is optional and only makes the block
// tighter — it is never required.
//
// It is deliberately NOT a link. A press in the panel must never open the
// advertisement by accident while the owner is editing it — the destination is
// printed underneath instead, so it can still be checked at a glance.

// The state of the banner is the panel's own pill (StatusChip), told which tone
// its message earns: showing → money arrived, scheduled → the owner's clock is
// running, expired → it failed to show, switched off → nothing to do.
const STATUS_TONE = {
  active: 'buy',
  scheduled: 'gold',
  disabled: 'neutral',
  expired: 'danger',
}

/** «1200 × 200 px» — the size label of one shape. */
const sizeLabel = (shape) => `${PRODUCT_BANNER_SIZES[shape].width} × ${PRODUCT_BANNER_SIZES[shape].height} px`

/** One shape of the place: the picture, or an honest empty frame. */
function PreviewShape({ title, shape, url, fallbackNote }) {
  const width = PRODUCT_BANNER_SIZES[shape].width
  const height = PRODUCT_BANNER_SIZES[shape].height

  return (
    <figure className="min-w-0">
      <figcaption className="mb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
          {title}
        </span>
        <span className="shrink-0 text-[10px] font-semibold tabular-nums text-text-muted">
          {sizeLabel(shape)}
        </span>
      </figcaption>

      <div
        className="overflow-hidden rounded-lg border border-primary/25 bg-bg"
        style={{ aspectRatio: `${width} / ${height}` }}
      >
        {url ? (
          // `object-contain`, exactly like the place itself
          // (src/components/ads/ProductBannerSlot.jsx): a creative whose
          // proportion is not the frame's is fitted INSIDE it with air around,
          // never trimmed. The preview would be lying if it cropped what the
          // page shows whole.
          <img
            src={url}
            alt=""
            width={width}
            height={height}
            loading="lazy"
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 border border-dashed border-primary/30 bg-primary/[0.04] px-3 text-center">
            <span className="text-[11px] font-bold text-primary">
              Зображення ще не завантажено
            </span>
            <span className="text-[10px] text-text-muted">{sizeLabel(shape)}</span>
          </div>
        )}
      </div>

      {fallbackNote ? (
        <p className="mt-1 text-[10px] leading-snug text-text-muted">{fallbackNote}</p>
      ) : null}
    </figure>
  )
}

/**
 * Everything the owner needs before publishing: both shapes, the state of the
 * banner and where it leads.
 *
 * `banner` is the DRAFT being edited (or a stored row) — the component derives
 * the status itself, so a preview can never claim «показується» for a banner
 * whose term has already run out.
 */
export default function ProductBannerPreview({ banner, status, statusLabel, daysLeft = 0, endsAtLabel = '' }) {
  const record = banner || {}
  const desktop = record.imageDesktopUrl || ''
  const mobile = record.imageMobileUrl || ''
  const tone = resolveTone(STATUS_TONE[status] || STATUS_TONE.disabled)
  const label = statusLabel || PRODUCT_BANNER_STATUS_LABELS[status] || ''

  return (
    <section className="rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h3 className="font-serif text-sm font-bold text-text">Попередній перегляд</h3>
          <p className="mt-0.5 text-[11px] leading-snug text-text-muted">
            Так банер стоятиме на сторінці оголошення — перед блоком «Інші оголошення продавця».
          </p>
        </div>
        {label ? (
          <StatusChip tone={tone} size="xs" className="shrink-0">
            {label}
          </StatusChip>
        ) : null}
      </div>

      <div className="space-y-4 p-4">
        <PreviewShape title="Комп’ютер" shape="desktop" url={desktop} />

        {/* On a phone the place is a block, not a strip — shown at its own
            proportions. Without a phone picture the wide one is fitted whole,
            so the owner sees the air that will appear above and below it. */}
        <PreviewShape
          title="Телефон"
          shape="mobile"
          url={mobile || desktop}
          fallbackNote={
            mobile
              ? ''
              : desktop
                ? 'Окремого зображення для телефона немає — широке вписується цілком, із полями зверху й знизу. Нічого не обрізається.'
                : ''
          }
        />

        <div className="rounded-lg border border-line bg-bg px-3 py-2">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
            Посилання
          </p>
          <p className="mt-0.5 break-all text-[11px] font-semibold text-text">
            {record.linkUrl || '— ще не вказано'}
          </p>
        </div>

        {status === 'active' && Number.isFinite(Number(daysLeft)) && daysLeft > 0 ? (
          <p className="text-[11px] leading-snug text-text-muted">
            Показується до {endsAtLabel || 'кінця строку'} — лишилось {daysLeft} дн.
          </p>
        ) : null}
      </div>
    </section>
  )
}
