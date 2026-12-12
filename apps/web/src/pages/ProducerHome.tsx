import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { OfferStatus, Order } from '../api/types'
import { Badge, EmptyState, ErrorBox, Skeleton } from '../components/ui'
import { StatusBadge, orderTitle } from '../components/OrderBits'
import { Icon } from '../components/Icon'
import { UserAvatar } from '../components/UserAvatar'
import { LockerDepositPanel, StallDepositPin, formatSlot } from '../components/LockerDepositPanel'
import { useAuth } from '../state/auth'
import { useI18n } from '../i18n'
import { useAsync } from '../lib/hooks'
import { useLive } from '../state/live'
import { money, timeHM } from '../lib/format'
import { productPhoto } from '../lib/photos'

function offerTone(status: OfferStatus): 'ok' | 'warn' | 'bad' | 'info' {
  if (status === 'ACTIVE') return 'ok'
  if (status === 'DRAFT') return 'warn'
  if (status === 'DISCARDED' || status === 'WITHDRAWN') return 'bad'
  return 'info'
}

/** Mesa de puesto (El Otro Lado): workbench oscuro, KPIs táctiles, handoff de taquilla y rail de ofertas. */
export function ProducerHome() {
  const { user } = useAuth()
  const { t, lang } = useI18n()
  const offers = useAsync(() => api.producerListOffers(), [])
  const orders = useAsync(() => api.producerOrders(), [])
  const [busyId, setBusyId] = useState('')
  const [actErr, setActErr] = useState<unknown>(null)
  const [depositOrder, setDepositOrder] = useState<Order | null>(null)
  const [depositBusy, setDepositBusy] = useState(false)
  const [recentDeposited, setRecentDeposited] = useState<Order[]>([])

  useLive('order.updated', orders.reload)
  useLive('offer.updated', offers.reload)

  const list = offers.data?.items ?? []
  const active = list.filter((o) => o.status === 'ACTIVE')
  const drafts = list.filter((o) => o.status === 'DRAFT')
  const toPrepare = (orders.data?.items ?? [])
    .filter((o) => o.status === 'PAID' || o.status === 'PREPARING')
    .sort((a, b) => a.pickup_until.localeCompare(b.pickup_until))
  const loading = offers.loading || orders.loading

  async function acceptOrder(o: Order) {
    setBusyId(o.id)
    setActErr(null)
    try {
      await api.producerAccept(o.id)
      orders.reload()
    } catch (e) {
      setActErr(e)
    } finally {
      setBusyId('')
    }
  }

  async function confirmDeposit() {
    if (!depositOrder) return
    setDepositBusy(true)
    setActErr(null)
    try {
      const updated = await api.producerDeposit(depositOrder.id)
      setDepositOrder(updated)
      setRecentDeposited((prev) => [updated, ...prev.filter((x) => x.id !== updated.id)].slice(0, 4))
      orders.reload()
    } catch (e) {
      setActErr(e)
    } finally {
      setDepositBusy(false)
    }
  }

  return (
    <div className="space-y-7">
      {/* Compact high-contrast workbench header */}
      <section
        aria-labelledby="ph-h"
        className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-br from-[#102b40] via-canvas to-[#081a29] px-6 py-6 sm:px-8 sm:py-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <UserAvatar
              email={user?.email}
              name={user?.display_name}
              size="lg"
              className="shrink-0 ring-2 ring-[#f5b82e]/50"
            />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#f5b82e]/35 bg-[#f5b82e]/12 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.1em] text-[#f5b82e]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
                  {t('prod.workbenchBadge')}
                </span>
                <span className="text-xs font-semibold uppercase tracking-[0.08em] text-muted">
                  {t('ui.producerKicker')}
                </span>
              </div>
              <h1
                id="ph-h"
                className="font-display text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl"
              >
                {user?.display_name ? t('ui.hi', { name: user.display_name }) : t('ui.producerTitle')}
              </h1>
              <p className="text-sm text-muted sm:text-base">{t('ui.producerSub')}</p>
            </div>
          </div>

          <Link
            to="/productor/publicar"
            className="btn !min-h-14 shrink-0 bg-[#f5b82e] px-7 text-base font-extrabold text-[#061522] shadow-[0_8px_28px_rgba(245,184,46,0.3)] hover:bg-[#ffc745]"
          >
            <Icon name="plus" className="h-5 w-5" />
            {t('ui.publishBig')}
          </Link>
        </div>
      </section>

      {!!(offers.error || orders.error) && (
        <ErrorBox
          error={offers.error ?? orders.error}
          onRetry={() => {
            offers.reload()
            orders.reload()
          }}
        />
      )}

      {/* Bold 3-card operational KPI strip */}
      <section aria-label={t('ui.kpis')} className="grid gap-4 sm:grid-cols-3">
        <div className="card flex flex-col justify-between gap-3 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">
            <span>{t('ui.kpiActive')}</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#34d399]/30 bg-[#34d399]/12 text-[#34d399]">
              <Icon name="box" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-4xl font-extrabold tracking-tight text-[#34d399] tabular sm:text-5xl">
            {loading ? '…' : active.length}
          </p>
        </div>

        <div className="card flex flex-col justify-between gap-3 border-[#f5b82e]/30 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">
            <span>{t('ui.kpiToPrepare')}</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#f5b82e]/35 bg-[#f5b82e]/14 text-[#f5b82e]">
              <Icon name="bag" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-4xl font-extrabold tracking-tight text-[#f5b82e] tabular sm:text-5xl">
            {loading ? '…' : toPrepare.length}
          </p>
        </div>

        <div className="card flex flex-col justify-between gap-3 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">
            <span>{t('ui.kpiDrafts')}</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-paper text-brand-dark">
              <Icon name="store" className="h-4 w-4" />
            </span>
          </div>
          <p className="font-display text-4xl font-extrabold tracking-tight text-brand-dark tabular sm:text-5xl">
            {loading ? '…' : drafts.length}
          </p>
        </div>
      </section>

      {/* Asymmetric 60/40 workbench split: Orders + Locker Handoff Dock (left) | Active Offers rail (right) */}
      <div className="grid gap-7 lg:grid-cols-[minmax(0,1.48fr)_minmax(0,1fr)] lg:items-start">
        <section aria-labelledby="ph-orders" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 id="ph-orders" className="font-display text-xl font-extrabold text-brand-dark">
                {t('ui.toPrepare')}
              </h2>
              {toPrepare.length > 0 && (
                <span className="rounded-full border border-[#f5b82e]/35 bg-[#f5b82e]/15 px-2.5 py-0.5 text-xs font-bold text-[#f5b82e] tabular">
                  {t('prod.ordersActiveCount', { n: toPrepare.length })}
                </span>
              )}
            </div>
            <Link
              to="/productor/pedidos"
              className="text-sm font-semibold text-brand transition-colors hover:text-brand-dark"
            >
              {t('ui.seeAll')}
            </Link>
          </div>

          {!!actErr && <ErrorBox error={actErr} />}
          {loading && <Skeleton count={2} />}
          {!loading && !toPrepare.length && (
            <EmptyState icon="bag" title={t('ui.noToPrepare')}>
              {t('ui.noToPrepareSub')}
            </EmptyState>
          )}

          <ul className="space-y-3.5">
            {toPrepare.slice(0, 6).map((o) => {
              const slot = o.locker?.slot
              const isPreparing = o.status === 'PREPARING'
              return (
                <li
                  key={o.id}
                  className={`card space-y-4 p-5 transition-colors ${
                    isPreparing ? 'border-[#f5b82e]/35' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge s={o.status} />
                        <span className="text-xs font-semibold text-muted tabular">
                          {t('order.pickupUntil', { to: timeHM(o.pickup_until, lang) })}
                        </span>
                      </div>
                      <p className="font-display text-lg font-extrabold text-brand-dark">
                        {orderTitle(o)}
                      </p>
                    </div>
                    <p className="font-display text-xl font-extrabold text-brand-dark tabular">
                      {money(o.total_cents ?? 0, lang)}
                    </p>
                  </div>

                  {isPreparing && slot && (
                    <StallDepositPin
                      orderId={o.id}
                      slot={slot}
                      marketName={o.locker?.market_name}
                      status={o.status}
                    />
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                    {o.status === 'PAID' ? (
                      <button
                        type="button"
                        className="btn !min-h-13 w-full bg-[#f5b82e] px-5 text-base font-extrabold text-[#061522] shadow-[0_6px_22px_rgba(245,184,46,0.25)] hover:bg-[#ffc745] sm:w-auto"
                        disabled={busyId === o.id}
                        onClick={() => void acceptOrder(o)}
                      >
                        <Icon name="lock" className="h-5 w-5" />
                        {t('prod.acceptAssign')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn !min-h-13 w-full bg-[#f5b82e] px-5 text-base font-extrabold text-[#061522] shadow-[0_6px_22px_rgba(245,184,46,0.28)] hover:bg-[#ffc745] sm:w-auto"
                        disabled={busyId === o.id}
                        onClick={() => {
                          setActErr(null)
                          setDepositOrder(o)
                        }}
                      >
                        <Icon name="box" className="h-5 w-5" />
                        {slot
                          ? t('prod.depositSlot', { n: formatSlot(slot) })
                          : t('prod.deposit')}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Recently deposited session rail so deposited orders never vanish silently */}
          {recentDeposited.length > 0 && (
            <div className="rounded-2xl border border-[#34d399]/30 bg-[#34d399]/8 p-4">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#34d399]">
                  <Icon name="check" className="h-4 w-4" />
                  {t('prod.recentlyDeposited')}
                </span>
                <Link
                  to="/sim/taquillas"
                  className="text-xs font-bold text-[#34d399] underline-offset-4 hover:underline"
                >
                  {t('lockerHandoff.viewLiveLocker')}
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentDeposited.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setDepositOrder(o)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#34d399]/35 bg-canvas/85 px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-[#34d399]"
                  >
                    <span className="font-mono font-bold text-[#34d399]">
                      #{formatSlot(o.locker?.slot)}
                    </span>
                    <span className="max-w-[180px] truncate">{orderTitle(o)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right rail: Active Offers */}
        <section aria-labelledby="ph-offers" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 id="ph-offers" className="font-display text-xl font-extrabold text-brand-dark">
              {t('ui.yourOffers')}
            </h2>
            <Link
              to="/productor/ofertas"
              className="text-sm font-semibold text-brand transition-colors hover:text-brand-dark"
            >
              {t('ui.seeAll')}
            </Link>
          </div>

          {loading && <Skeleton count={2} />}
          {!loading && !list.length && (
            <EmptyState
              icon="basket"
              title={t('ui.noOffersYet')}
              action={
                <Link
                  to="/productor/publicar"
                  className="btn !min-h-12 bg-[#f5b82e] font-bold text-[#061522] hover:bg-[#ffc745]"
                >
                  {t('ui.publishBig')}
                </Link>
              }
            >
              {t('ui.noOffersYetSub')}
            </EmptyState>
          )}

          <ul className="space-y-3">
            {list.slice(0, 6).map((o) => {
              const thumb = o.product.photo_url || productPhoto(o.product.name)
              return (
                <li
                  key={o.id}
                  className="card flex items-center justify-between gap-3.5 p-3.5 transition-colors hover:border-white/25"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={o.product.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-line object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-line bg-paper text-brand">
                        <Icon name="basket" className="h-5 w-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{o.product.name}</p>
                      <p className="text-sm text-muted tabular">
                        <span className="font-bold text-brand-dark">{money(o.price_cents, lang)}</span>
                        {' · '}
                        {t('ui.unitsLeft', { n: o.qty_available })}
                      </p>
                    </div>
                  </div>
                  <Badge tone={offerTone(o.status)}>{t(`offerStatus.${o.status}`, {}, o.status)}</Badge>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      {depositOrder && (
        <LockerDepositPanel
          order={depositOrder}
          mode={depositOrder.status === 'IN_LOCKER' ? 'IN_LOCKER' : 'PREPARING'}
          busy={depositBusy}
          onConfirmDeposit={confirmDeposit}
          onClose={() => setDepositOrder(null)}
        />
      )}
    </div>
  )
}
