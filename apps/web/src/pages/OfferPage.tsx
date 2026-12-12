import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../api/client'
import { ProductArt } from '../components/ProductArt'
import { OfferBadges, StateLine } from '../components/OfferCard'
import { ErrorBox, Notice, Spinner } from '../components/ui'
import { Icon } from '../components/Icon'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { useLive } from '../state/live'
import { useAsync, useOnline } from '../lib/hooks'
import { cardState, discountPct } from '../lib/offers'
import { dateLong, distanceLabel, money, timeHM, uuid } from '../lib/format'

export function OfferPage() {
  const { id = '' } = useParams()
  const { t, lang } = useI18n()
  const { user, points } = useAuth()
  const nav = useNavigate()
  const online = useOnline()
  const [qty, setQty] = useState(1)
  // El coste y el máximo los calcula el servidor para la cantidad elegida (con debounce).
  const [qtyD, setQtyD] = useState(1)
  useEffect(() => {
    const h = window.setTimeout(() => setQtyD(qty), 350)
    return () => window.clearTimeout(h)
  }, [qty])
  const res = useAsync(() => api.getOffer(id, qtyD), [id, user?.id, qtyD])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const key = useRef<string | null>(null)

  useLive('offer.updated', (e) => {
    if ((e as { offer_id: string }).offer_id === id) res.reload()
  })
  useLive('reconnect', res.reload)

  if (res.loading) return <Spinner />
  if (res.error || !res.data) return <ErrorBox error={res.error} onRetry={res.reload} />

  const o = res.data
  const d = o.decision ?? null
  const state = cardState(o, user, d, points?.left ?? null)
  const soldOut = o.qty_available <= 0 || o.status === 'SOLD_OUT'
  const stock = o.effective_stock ?? o.qty_available
  const maxQty = Math.max(1, Math.min(o.qty_available, d && d.max_units > 0 ? d.max_units : o.qty_available))
  const q = Math.min(Math.max(1, qty), maxQty)
  const canBuy = state.kind === 'ok' && online && qty === qtyD
  const pct = discountPct(o)

  const totalCents = o.price_cents * q
  const refTotalCents = o.reference_price_cents && o.reference_price_cents > o.price_cents ? o.reference_price_cents * q : null
  const savedCents = refTotalCents ? refTotalCents - totalCents : 0
  const savedLabel = savedCents > 0 ? money(savedCents, lang) : ''

  async function reserve() {
    setBusy(true)
    setErr(null)
    // Misma clave mientras se reintenta la misma petición; nueva si cambia el pedido.
    key.current ??= uuid()
    try {
      const order = await api.createOrder([{ offer_id: o.id, qty: q }], key.current)
      nav(`/pedidos/${order.id}`)
    } catch (e) {
      setErr(e)
      if (e instanceof ApiError) key.current = null
      res.reload()
    } finally {
      setBusy(false)
    }
  }

  const refrigerated = o.product.food_class === 'REFRIGERATED'
  const per = o.product.unit || ''

  return (
    <article className="space-y-6 pb-8">
      <Link to="/" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-muted transition hover:text-brand-dark">
        &larr; {t('common.back')}
      </Link>

      <div className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Columna izquierda: foto grande y detalles del producto */}
        <div className="space-y-5">
          <div className="overflow-hidden rounded-3xl border border-line bg-canvas">
            <ProductArt offer={o} className="aspect-[4/3] w-full">
              {!soldOut && pct !== null && (
                <div className="pointer-events-none absolute left-4 top-4">
                  <span className="inline-flex items-center rounded-full bg-accent-fill px-3 py-1 text-sm font-extrabold text-brand-dark shadow-xs tabular-nums">
                    {t('offer.discount', { n: pct })}
                  </span>
                </div>
              )}
              {soldOut && <div className="absolute inset-0 bg-canvas/55 grayscale" aria-hidden="true" />}
            </ProductArt>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-muted">
              <span>{o.stall.name}</span>
              {o.stall.market_name && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{o.stall.market_name}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-brand-dark sm:text-3xl">
              {o.product.name}
            </h1>
            <OfferBadges o={o} hideDiscount />
          </div>

          <section className="card divide-y divide-line overflow-hidden text-sm">
            <div className="flex items-start gap-3 p-4">
              <Icon name={refrigerated ? 'therm' : 'box'} className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
              <p className="font-medium text-ink">
                {t('offer.pickupPlace', {
                  kind: refrigerated ? t('offer.lockerCold') : t('offer.lockerAmbient'),
                  day: dateLong(o.pickup_from, lang),
                  from: timeHM(o.pickup_from, lang),
                  to: timeHM(o.pickup_until, lang),
                })}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 tabular-nums">
              <span className="inline-flex items-center gap-2 font-semibold text-ink">
                <Icon name="basket" className="h-4.5 w-4.5 text-brand" />
                {t('offer.left', { n: stock, count: stock })}
              </span>
              {o.distance_m != null && (
                <span className="inline-flex items-center gap-2 font-medium text-muted">
                  <Icon name="pin" className="h-4.5 w-4.5" />
                  {t('offer.distance', { d: distanceLabel(o.distance_m, lang) })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 text-muted">
              <span>
                <strong className="font-semibold text-ink">{t('offer.allergens')}:</strong>{' '}
                {o.product.allergens?.length ? o.product.allergens.join(', ') : t('offer.noAllergens')}
              </span>
              <span aria-hidden="true">·</span>
              <span>{o.consume_by === 'TODAY' ? t('offer.consumeToday') : t('offer.bestBefore')}</span>
            </div>
          </section>
        </div>

        {/* Columna derecha: tarjeta fija «Resumen del rescate» (euros y puntos separados con claridad) */}
        <aside className="card space-y-5 p-6 lg:sticky lg:top-20" aria-labelledby="rescue-summary-h">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="rescue-summary-h" className="font-display text-lg font-bold text-brand-dark">
              {t('offer.todayForYou')}
            </h2>
            {per && <span className="text-xs font-semibold text-muted tabular-nums">{money(o.price_cents, lang)} / {per}</span>}
          </div>

          <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper/70">
            {/* Fila 1: Euros (Pagas hoy) */}
            <div className="space-y-1.5 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  {t('offer.youPay', {}, 'Pagas hoy')}
                </span>
                {savedCents > 0 && (
                  <span className="inline-flex items-center rounded-full bg-ok-soft px-2.5 py-0.5 text-xs font-bold text-ok tabular-nums">
                    {t('offer.youSave', { save: savedLabel }, `Ahorras ${savedLabel}`)}
                  </span>
                )}
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-3xl font-extrabold tracking-tight text-brand-dark tabular-nums">
                  {money(totalCents, lang)}
                </span>
                {refTotalCents && (
                  <span className="text-sm font-medium text-muted line-through tabular-nums">
                    {money(refTotalCents, lang)}
                  </span>
                )}
              </div>
            </div>

            {/* Fila 2: Puntos de reparto */}
            <div className="space-y-1.5 p-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">
                  {t('offer.pointsCostLabel', {}, 'Puntos de reparto')}
                </span>
                {d ? (
                  <span className="inline-flex items-center gap-1 font-display text-2xl font-extrabold tracking-tight text-brand tabular-nums">
                    <Icon name="star" className="h-4.5 w-4.5" />
                    {t('points.chip', { n: d.points_cost })}
                  </span>
                ) : (
                  <span className="text-sm font-semibold text-muted">—</span>
                )}
              </div>
              <p className="text-xs leading-relaxed text-muted">
                {d
                  ? t('offer.pointsExplainShort', {}, 'Los puntos sirven para repartir el género entre más vecinos; no tienen valor en dinero.')
                  : t('offer.rulesNeedLogin')}
              </p>
            </div>
          </div>

          {/* Selector de cantidad */}
          {!soldOut && (state.kind === 'ok' || state.kind === 'anon') && (
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-sm font-semibold text-ink" id="qty-l">{t('offer.qty')}</span>
                {d && d.max_units > 0 && (
                  <p className="text-xs text-muted tabular-nums">{t('offer.maxPer', { n: d.max_units, unit: per })}</p>
                )}
              </div>
              <div className="inline-flex items-center gap-1 rounded-full border border-line bg-canvas p-1" role="group" aria-labelledby="qty-l">
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-brand-dark transition hover:bg-paper-2 disabled:opacity-40"
                  aria-label={t('offer.less')}
                  disabled={q <= 1}
                  onClick={() => { setQty(q - 1); key.current = null }}
                >
                  <Icon name="minus" className="h-4 w-4" />
                </button>
                <output className="w-10 text-center font-display text-lg font-extrabold text-brand-dark tabular-nums" aria-live="polite">
                  {q}
                </output>
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full text-brand-dark transition hover:bg-paper-2 disabled:opacity-40"
                  aria-label={t('offer.more')}
                  disabled={q >= maxQty}
                  onClick={() => { setQty(q + 1); key.current = null }}
                >
                  <Icon name="plus" className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {state.kind !== 'ok' && (
            <div className="rounded-2xl bg-paper p-3.5">
              <StateLine o={o} d={d} />
            </div>
          )}

          {!online && <Notice icon="wifi" tone="warn">{t('offline.noBuy')}</Notice>}
          {!!err && <ErrorBox error={err} />}

          {/* Acción principal según estado */}
          {state.kind === 'ok' && (
            <button className="btn btn-primary w-full" disabled={!canBuy || busy} onClick={reserve}>
              {busy ? t('common.loading') : t('offer.reservePay')}
            </button>
          )}
          {state.kind === 'unverified' && (
            <Link className="btn btn-accent w-full" to="/verificar-edad">{t('age.cta')}</Link>
          )}
          {state.kind === 'anon' && (
            <Link className="btn btn-primary w-full" to="/entrar" state={{ from: `/oferta/${o.id}` }}>{t('auth.login')}</Link>
          )}

          {/* Reglas adicionales colapsadas para no saturar */}
          <details className="border-t border-line pt-3 text-xs text-muted">
            <summary className="cursor-pointer font-semibold text-muted hover:text-brand-dark">
              {t('offer.rules')}
            </summary>
            <ul className="mt-2.5 space-y-1.5">
              {d && d.reasons.length > 0 && (
                <li>
                  <strong className="text-ink">{t('offer.reason')}</strong>{' '}
                  {d.reasons.map((r) => t(r, {}, t(`reasons.${r}`, {}, r))).join(' ')}
                </li>
              )}
              {d && d.rules_applied.length > 0 && (
                <li>
                  {t('offer.rules')}: {d.rules_applied.map((r) => t(`rules.${r}`, {}, r)).join(' · ')}
                </li>
              )}
              {o.policy_profile && <li>{t('offer.profile')}: {t(`profile.${o.policy_profile}`)}</li>}
              <li>{t('offer.serverRecalc')}</li>
            </ul>
          </details>
        </aside>
      </div>
    </article>
  )
}
