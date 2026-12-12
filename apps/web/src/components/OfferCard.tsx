import { Link } from 'react-router-dom'
import type { Decision, Offer } from '../api/types'
import { ProductArt } from './ProductArt'
import { Badge } from './ui'
import { Icon } from './Icon'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { useServerTime } from '../state/servertime'
import { cardState, discountPct } from '../lib/offers'
import { distanceLabel, minutesLeft, money, timeHM, weekday } from '../lib/format'

/** Insignias limpias y escaneables para la vista de detalle de oferta. */
export function OfferBadges({ o, hideDiscount = false }: { o: Offer; hideDiscount?: boolean }) {
  const { t } = useI18n()
  const { nowMs } = useServerTime()
  const m = minutesLeft(o.pickup_until, nowMs())
  const pct = discountPct(o)
  const soldOut = o.qty_available <= 0 || o.status === 'SOLD_OUT'
  const stock = o.effective_stock ?? o.qty_available
  const showDiscount = !hideDiscount && pct !== null && !soldOut
  const showUrgent = !soldOut && stock <= 3
  const showClosing = !soldOut && m > 0 && m <= 60
  if (!showDiscount && !soldOut && !showUrgent && !showClosing) return null

  return (
    <div className="flex flex-wrap items-center gap-2 tabular-nums">
      {showDiscount && (
        <span className="inline-flex items-center rounded-full bg-accent-fill px-3 py-1 text-xs font-extrabold text-brand-dark">
          {t('offer.discount', { n: pct })}
        </span>
      )}
      {soldOut && <Badge icon="x">{t('offer.soldOut')}</Badge>}
      {showUrgent && <Badge tone="bad" icon="alert">{t('offer.lastUnits')}</Badge>}
      {showClosing && <Badge tone="warn" icon="clock">{t('offer.closesIn', { n: m })}</Badge>}
    </div>
  )
}

export function StateLine({ o, d, compact = false }: { o: Offer; d: Decision | null | undefined; compact?: boolean }) {
  const { t, lang } = useI18n()
  const { user, points } = useAuth()
  const s = cardState(o, user, d, points?.left ?? null)
  const size = compact ? 'text-xs' : 'text-sm'
  switch (s.kind) {
    case 'soldout':
      return <p className={`${size} font-semibold text-muted`}>{t('offer.soldOutLong')}</p>
    case 'anon':
      return <p className={`${size} font-semibold text-brand`}>{t('offer.loginToReserve')}</p>
    case 'unverified':
      return <p className={`${size} font-semibold text-accent`}>{t('offer.verifyAge')}</p>
    case 'nopoints':
      return (
        <p className={`${size} font-semibold text-danger tabular-nums`}>
          {s.missing !== null ? t('offer.missingPoints', { n: s.missing, count: s.missing }) : t('offer.noPoints')}
          {!compact && points ? ` ${t('offer.renewsOn', { day: weekday(points.renews_at, lang) })}` : ''}
        </p>
      )
    case 'max':
      return <p className={`${size} font-semibold text-accent tabular-nums`}>{t('offer.maxToday', { n: s.max })}</p>
    case 'denied':
      return <p className={`${size} font-semibold text-danger`}>{t(s.reason, {}, t('offer.denied'))}</p>
    case 'ok':
      return <p className={`${size} font-semibold text-brand`}>{t('offer.reserve')}</p>
    default:
      return null
  }
}

/** Tarjeta de oferta: foto limpia con insignia única de descuento, precio tabular dominante y reparto justo. */
export function OfferCard({ o, d, compact = false }: { o: Offer; d: Decision | null | undefined; compact?: boolean }) {
  const { t, lang } = useI18n()
  const { user, points } = useAuth()
  const { nowMs } = useServerTime()
  const soldOut = o.qty_available <= 0 || o.status === 'SOLD_OUT'
  const stock = o.effective_stock ?? o.qty_available
  const state = cardState(o, user, d, points?.left ?? null)
  const blocked = !soldOut && state.kind !== 'ok' && state.kind !== 'anon' && state.kind !== 'unknown'
  const pct = discountPct(o)
  const mins = minutesLeft(o.pickup_until, nowMs())

  const urgentLabel = soldOut
    ? { text: t('offer.soldOut'), cls: 'bg-ink/85 text-white' }
    : stock <= 3
      ? { text: t('offer.lastUnits'), cls: 'bg-canvas/95 text-danger shadow-xs' }
      : mins > 0 && mins <= 60
        ? { text: t('offer.closesIn', { n: mins }), cls: 'bg-canvas/95 text-brand-dark shadow-xs' }
        : null

  return (
    <Link
      to={`/oferta/${o.id}`}
      className={`card group flex flex-col overflow-hidden focus-visible:outline-offset-4 ${compact ? 'w-[260px] shrink-0 snap-start lg:w-[250px]' : ''} ${soldOut ? 'opacity-70' : ''}`}
      aria-label={`${o.product.name}, ${o.stall.name}, ${money(o.price_cents, lang)}`}
    >
      <ProductArt offer={o} className={compact ? 'h-40' : 'h-44'}>
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          {!soldOut && pct !== null ? (
            <span className="inline-flex items-center rounded-full bg-accent-fill px-2.5 py-1 text-xs font-extrabold tracking-tight text-brand-dark shadow-xs tabular-nums">
              {t('offer.discount', { n: pct })}
            </span>
          ) : (
            <span />
          )}
          {urgentLabel && (
            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold backdrop-blur-xs tabular-nums ${urgentLabel.cls}`}>
              {urgentLabel.text}
            </span>
          )}
        </div>
        {soldOut && <div className="absolute inset-0 bg-canvas/55 grayscale" aria-hidden="true" />}
      </ProductArt>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="space-y-0.5">
          <p className="truncate text-xs font-medium text-muted">{o.stall.name}</p>
          <h3 className="truncate font-display text-lg font-bold leading-snug text-brand-dark">{o.product.name}</h3>
        </div>

        <div className="flex items-baseline gap-2 pt-0.5">
          <span className={`font-display text-2xl font-extrabold tracking-tight tabular-nums ${soldOut ? 'text-muted' : 'text-brand-dark'}`}>
            {money(o.price_cents, lang)}
          </span>
          {o.reference_price_cents && o.reference_price_cents > o.price_cents ? (
            <span className="text-sm font-medium text-muted line-through tabular-nums">
              {money(o.reference_price_cents, lang)}
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted tabular-nums">
          <span className={soldOut ? 'text-muted' : stock <= 3 ? 'font-semibold text-danger' : 'font-semibold text-ink'}>
            {soldOut ? t('offer.soldOut') : t('offer.left', { n: stock, count: stock })}
          </span>
          <span className="inline-flex items-center gap-1">
            <Icon name="clock" className="h-3.5 w-3.5 shrink-0" />
            {timeHM(o.pickup_from, lang)}–{timeHM(o.pickup_until, lang)}
          </span>
          {o.distance_m != null && (
            <span className="inline-flex items-center gap-1">
              <Icon name="pin" className="h-3.5 w-3.5 shrink-0" />
              {distanceLabel(o.distance_m, lang)}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
          {soldOut ? (
            <span className="font-medium text-muted">{t('offer.soldOutLong')}</span>
          ) : blocked ? (
            <div className="flex w-full items-center justify-between gap-2">
              <StateLine o={o} d={d} compact />
              {['nopoints', 'max', 'denied'].includes(state.kind) && (
                <span className="shrink-0 font-semibold text-muted">{t('offer.seeWhy')}</span>
              )}
            </div>
          ) : d ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-brand-dark tabular-nums">
              <Icon name="star" className="h-3.5 w-3.5 shrink-0 text-brand" />
              {t('offer.fairPointsTag', { n: d.points_cost }, `${d.points_cost} pts · reparto justo`)}
            </span>
          ) : (
            <span className="font-semibold text-brand">{t('offer.loginToReserve')}</span>
          )}
        </div>
      </div>
    </Link>
  )
}
