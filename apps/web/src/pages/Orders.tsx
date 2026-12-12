import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { PaymentIntent } from '../api/types'
import { EmptyState, ErrorBox, Notice, PageTitle, Spinner } from '../components/ui'
import { StatusBadge, orderTitle } from '../components/OrderBits'
import { Qr } from '../components/Qr'
import { Icon } from '../components/Icon'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { useServerTime } from '../state/servertime'
import { usePresentation } from '../state/presentation'
import { useLive } from '../state/live'
import { useAsync, useOnline } from '../lib/hooks'
import { dateTime, minutesLeft, money, timeHM } from '../lib/format'

export function OrdersPage() {
  const { t, lang } = useI18n()
  const res = useAsync(() => api.listOrders(), [])
  useLive('order.updated', res.reload)
  useLive('reconnect', res.reload)
  if (res.loading) return <Spinner />
  if (res.error) return <ErrorBox error={res.error} onRetry={res.reload} />
  const items = [...(res.data?.items ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <div className="space-y-5">
      <PageTitle>{t('orders.title')}</PageTitle>
      {!items.length && (
        <EmptyState icon="bag" title={t('orders.empty')} action={<Link to="/" className="btn btn-primary">{t('nav.offers')}</Link>} />
      )}
      <ul className="space-y-3">
        {items.map((o) => (
          <li key={o.id}>
            <Link to={`/pedidos/${o.id}`} className="card block space-y-2.5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge s={o.status} />
                <span className="text-xs font-medium text-muted tabular-nums">{dateTime(o.created_at, lang)}</span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-display text-lg font-bold text-brand-dark">{orderTitle(o)}</p>
                <span className="font-display text-lg font-extrabold text-brand-dark tabular-nums">
                  {money(o.total_cents, lang)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted tabular-nums">
                {o.stall?.name && <span>{o.stall.name}</span>}
                <span>{t('order.pts', { n: o.points_cost })}</span>
                <span className="inline-flex items-center gap-1">
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  {t('order.pickupUntil', { to: timeHM(o.pickup_until, lang) })}
                </span>
              </div>
              {o.status === 'IN_LOCKER' && (
                <div className="pt-1">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand-dark">
                    <Icon name="lock" className="h-3.5 w-3.5" />
                    {t('order.inLockerShort', { slot: o.locker?.slot ?? '?' })}
                  </span>
                </div>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function OrderPage() {
  const { id = '' } = useParams()
  const { t, lang } = useI18n()
  const { refreshPoints } = useAuth()
  const { demoMode, nowMs } = useServerTime()
  const { techMode } = usePresentation()
  const online = useOnline()
  const res = useAsync(() => api.getOrder(id), [id])
  const [pay, setPay] = useState<PaymentIntent | null>(null)
  const [payErr, setPayErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const reload = res.reload
  useLive('order.updated', (e) => {
    if ((e as { order_id: string }).order_id === id) {
      reload()
      void refreshPoints()
    }
  })
  useLive('reconnect', reload)
  const status = res.data?.status
  // Respaldo si el SSE no llega: sondeo suave mientras el pedido está en curso.
  useEffect(() => {
    if (!status || !['HELD', 'PAID', 'PREPARING'].includes(status)) return
    const i = window.setInterval(reload, 8000)
    return () => window.clearInterval(i)
  }, [status, reload])

  if (res.loading) return <Spinner />
  if (res.error || !res.data) return <ErrorBox error={res.error} onRetry={res.reload} />
  const o = res.data

  async function doPay(simulate?: 'success' | 'failure' | 'delay') {
    setBusy(true)
    setPayErr(null)
    try {
      let sim = simulate
      try {
        if (!sim && demoMode && localStorage.getItem('mc_sim_pay') === 'failure') {
          sim = 'failure'
          localStorage.removeItem('mc_sim_pay') // un solo uso
        }
      } catch {
        /* sin almacenamiento */
      }
      setPay(await api.payOrder(o.id, demoMode ? sim : undefined))
      await refreshPoints()
    } catch (e) {
      setPayErr(e)
    } finally {
      setBusy(false)
      reload()
    }
  }

  const holdMin = o.hold_expires_at ? minutesLeft(o.hold_expires_at, nowMs()) : null

  return (
    <article className="mx-auto max-w-2xl space-y-5 pb-8">
      <Link to="/pedidos" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-brand-dark">
        &larr; {t('orders.title')}
      </Link>

      {/* Tarjeta de pase de recogida en taquilla (destacada cuando el pedido ya está listo) */}
      {o.status === 'IN_LOCKER' && (
        <section
          className="flex flex-col items-center gap-5 rounded-3xl bg-brand-dark p-6 text-center text-white sm:p-8"
          aria-labelledby="code-h"
        >
          <div className="space-y-2">
            <h2 id="code-h" className="font-display text-xl font-bold text-white sm:text-2xl">
              {t('order.pickupCodeTitle')}
            </h2>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/12 px-4 py-1.5 text-sm font-semibold text-accent-fill">
              <Icon name="lock" className="h-4 w-4" />
              {t('order.inLocker', { slot: o.locker?.slot ?? '?', market: o.locker?.market_name ?? '' })}
            </p>
          </div>

          {o.pickup_code ? (
            <>
              <div className="rounded-2xl border border-white/15 bg-white/8 px-6 py-4">
                <p
                  className="font-mono text-4xl font-extrabold tracking-[0.28em] text-white tabular-nums sm:text-5xl"
                  aria-label={t('order.codeAria', { code: o.pickup_code.split('').join(' ') })}
                >
                  {o.pickup_code}
                </p>
              </div>
              <div className="rounded-2xl bg-white p-4 shadow-sm">
                <Qr value={o.pickup_code} label={t('order.qrAlt')} />
              </div>
            </>
          ) : (
            <Notice icon="info">{t('order.noCode')}</Notice>
          )}

          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-white/80 tabular-nums">
            <Icon name="clock" className="h-4 w-4" />
            {t('order.pickupUntil', { to: timeHM(o.pickup_until, lang) })}
          </p>
        </section>
      )}

      {/* Recibo del pedido */}
      <section className="card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-extrabold text-brand-dark">{t('order.title')}</h1>
          <StatusBadge s={o.status} />
        </div>

        <p className="text-sm text-muted">{t(`order.help.${o.status}`, {}, '')}</p>

        <ul className="divide-y divide-line border-y border-line text-sm">
          {o.items.map((i) => (
            <li key={i.offer_id} className="flex items-center justify-between gap-4 py-3">
              <span className="font-medium text-ink">
                <span className="mr-1.5 font-bold tabular-nums text-brand-dark">{i.qty}×</span>
                {i.product_name}
              </span>
              <span className="font-semibold text-ink tabular-nums">{money(i.unit_cents * i.qty, lang)}</span>
            </li>
          ))}
        </ul>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold text-ink">{t('order.total')}</span>
            <span className="font-display text-2xl font-extrabold text-brand-dark tabular-nums">
              {money(o.total_cents, lang)}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted tabular-nums">
            <span>{t('order.pts', { n: o.points_cost })}</span>
            <span aria-hidden="true">·</span>
            <span>{t('order.pickupUntil', { to: timeHM(o.pickup_until, lang) })}</span>
            {o.stall && (
              <>
                <span aria-hidden="true">·</span>
                <span>{o.stall.name}</span>
              </>
            )}
          </div>
          {o.rules_applied.length > 0 && (
            <p className="pt-1 text-xs text-muted">
              {t('offer.rules')}: {o.rules_applied.map((r) => t(`rules.${r}`, {}, r)).join(' · ')}
            </p>
          )}
        </div>
      </section>

      {/* Pago (solo en estado HELD) */}
      {o.status === 'HELD' && (
        <section className="card space-y-4 p-6" aria-labelledby="pay-h">
          <h2 id="pay-h" className="font-display text-lg font-bold text-brand-dark">{t('pay.title')}</h2>
          {holdMin !== null && (
            <Notice icon="clock" tone="warn">
              <span className="tabular-nums">{holdMin > 0 ? t('pay.holdLeft', { n: holdMin }) : t('pay.holdExpiring')}</span>
            </Notice>
          )}
          {!online && <Notice icon="wifi" tone="warn">{t('offline.noBuy')}</Notice>}
          {!!payErr && <ErrorBox error={payErr} />}
          {pay?.status === 'FAILED' && <Notice icon="alert" tone="bad">{t('errors.payment_failed')}</Notice>}
          {pay?.status === 'PENDING' && <Notice icon="clock">{t('pay.pending')}</Notice>}
          {pay?.checkout_url && pay.status === 'PENDING' && (
            <a className="btn btn-secondary w-full" href={pay.checkout_url}>{t('pay.openCheckout')}</a>
          )}
          <button className="btn btn-primary w-full" disabled={busy || !online} onClick={() => doPay('success')}>
            {t('pay.pay', { amount: money(o.total_cents, lang) })}
          </button>
          <p className="text-center text-xs text-muted">{t('pay.simNote')}</p>

          {/* Controles técnicos de fallo/retardo: ocultos en modo presentación */}
          {demoMode && techMode && (
            <div className="space-y-2.5 rounded-2xl border border-dashed border-line bg-paper p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">
                {t('demo.techModeOn', {}, 'Modo técnico activo')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-secondary" disabled={busy || !online} onClick={() => doPay('failure')}>
                  {t('pay.simFail')}
                </button>
                <button className="btn btn-secondary" disabled={busy || !online} onClick={() => doPay('delay')}>
                  {t('pay.simDelay')}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </article>
  )
}
