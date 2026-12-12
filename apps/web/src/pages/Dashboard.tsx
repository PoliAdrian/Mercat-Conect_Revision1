import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import type { Offer } from '../api/types'
import { OfferCard } from '../components/OfferCard'
import { Button, EmptyState, ErrorBox, Skeleton } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'
import { UserAvatar } from '../components/UserAvatar'
import { useI18n } from '../i18n'
import { useAuth } from '../state/auth'
import { useServerTime } from '../state/servertime'
import { useLive } from '../state/live'
import { useAsync } from '../lib/hooks'
import { inlineDecision } from '../lib/offers'
import { weekday } from '../lib/format'

const SORTS = ['closing_soon', 'savings', 'price_asc', 'price_desc', 'newest', 'distance'] as const
type Sort = (typeof SORTS)[number]

function useDebounced<T>(v: T, ms: number): T {
  const [x, setX] = useState(v)
  useEffect(() => {
    const id = window.setTimeout(() => setX(v), ms)
    return () => window.clearTimeout(id)
  }, [v, ms])
  return x
}

export function Dashboard() {
  const { t, lang } = useI18n()
  const { user, points } = useAuth()
  const { nowMs } = useServerTime()
  const [market, setMarket] = useState('')
  const [category, setCategory] = useState('')
  const [sort, setSort] = useState<Sort>('distance')
  const [qText, setQText] = useState('')
  const [allergen, setAllergen] = useState('')
  const [nowOnly, setNowOnly] = useState(false)
  const [maxPrice, setMaxPrice] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const q = useDebounced(qText.trim(), 300)

  const serverSort = sort === 'savings' ? 'closing_soon' : sort
  const res = useAsync(() => api.listOffers({ market: market || undefined, sort: serverSort, q: q || undefined }), [market, serverSort, q, user?.id])

  const [items, setItems] = useState<Offer[]>([])
  useEffect(() => {
    if (res.data) setItems(res.data.items)
  }, [res.data])

  // Listas de filtros acumuladas (el filtro de mercado reduce el listado).
  const [markets, setMarkets] = useState<Record<string, string>>({})
  const [categories, setCategories] = useState<string[]>([])
  useEffect(() => {
    if (!items.length) return
    setMarkets((m) => {
      const n = { ...m }
      for (const o of items) n[o.stall.market_id] = o.stall.market_name ?? n[o.stall.market_id] ?? o.stall.market_id.slice(0, 8)
      return n
    })
    setCategories((c) => Array.from(new Set([...c, ...items.map((o) => o.stall.category)])).sort())
  }, [items])

  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // GET /offers trae `decision` por oferta cuando hay sesión.
  const decisions = useMemo(() => Object.fromEntries(items.map((o) => [o.id, inlineDecision(o)])), [items])

  useLive('offer.updated', (e) => {
    const ev = e as { offer_id: string; qty_available: number; status: Offer['status']; price_cents?: number }
    setItems((l) =>
      l.map((o) =>
        o.id === ev.offer_id
          ? {
              ...o,
              qty_available: ev.qty_available,
              status: ev.status,
              price_cents: ev.price_cents ?? o.price_cents,
              effective_stock: o.effective_stock === undefined ? undefined : Math.min(o.effective_stock, ev.qty_available),
            }
          : o,
      ),
    )
    // El coste en puntos puede haber cambiado: recarga agrupada.
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(res.reload, 800)
  })
  useLive('reconnect', () => {
    res.reload()
  })

  const allergens = useMemo(() => Array.from(new Set(items.flatMap((o) => o.product.allergens ?? []))).sort(), [items])

  const now = nowMs()
  const visible = useMemo(() => {
    const maxCents = maxPrice ? Math.round(parseFloat(maxPrice.replace(',', '.')) * 100) : null
    let l = items.filter((o) => !category || o.stall.category === category)
    if (allergen) l = l.filter((o) => !(o.product.allergens ?? []).includes(allergen))
    if (nowOnly) l = l.filter((o) => new Date(o.pickup_from).getTime() <= now && now <= new Date(o.pickup_until).getTime())
    if (maxCents !== null && !Number.isNaN(maxCents)) l = l.filter((o) => o.price_cents <= maxCents)
    if (sort === 'savings') {
      const save = (o: Offer) => (o.reference_price_cents ?? o.price_cents) - o.price_cents
      l = [...l].sort((a, b) => save(b) - save(a))
    }
    const out = (o: Offer) => (o.qty_available <= 0 || o.status === 'SOLD_OUT' ? 1 : 0)
    return [...l].sort((a, b) => out(a) - out(b))
  }, [items, category, allergen, nowOnly, maxPrice, sort, now])

  const near500 = useMemo(
    () => visible.filter((o) => o.distance_m != null && o.distance_m < 500 && o.qty_available > 0).slice(0, 8),
    [visible],
  )

  const closing = useMemo(() => {
    const nearIds = new Set(near500.map((o) => o.id))
    const list = visible
      .filter((o) => o.qty_available > 0 && new Date(o.pickup_until).getTime() > now)
      .sort((a, b) => new Date(a.pickup_until).getTime() - new Date(b.pickup_until).getTime())
      .slice(0, 6)
    // Evita repetir el mismo carrusel si coincide exactamente con «A menos de 500 m».
    if (near500.length > 0 && list.length > 0 && list.every((o) => nearIds.has(o.id))) return []
    return list
  }, [visible, near500, now])

  const extraFilterCount = (allergen ? 1 : 0) + (maxPrice ? 1 : 0) + (nowOnly ? 1 : 0)
  const filtered = !!(category || allergen || nowOnly || maxPrice || q || market)
  const anon = !user
  const pointsLeft = points?.left ?? 0
  const allowance = points?.allowance ?? 0
  const pct = allowance > 0 ? Math.min(100, Math.round((pointsLeft / allowance) * 100)) : 0
  const verifyPending = !!user && (!user.age_verified || user.status === 'PENDING')

  function clearAllFilters() {
    setCategory('')
    setQText('')
    setMarket('')
    setAllergen('')
    setMaxPrice('')
    setNowOnly(false)
  }

  return (
    <div className="space-y-8">
      {anon && <AnonHero />}

      {user && (
        <section aria-labelledby="hello-h" className="grid gap-5 lg:grid-cols-[1fr_minmax(0,24rem)] lg:items-center">
          <div className="flex items-center gap-4">
            <UserAvatar email={user.email} name={user.display_name} size="lg" />
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">{t('ui.today')}</p>
              <h1 id="hello-h" className="font-display text-3xl font-extrabold tracking-tight text-brand-dark sm:text-4xl">
                {t('ui.hi', { name: user.display_name.split(' ')[0] })}
              </h1>
              <p className="text-sm text-muted sm:text-base">{t('ui.heroSubUser')}</p>
            </div>
          </div>

          {points && (
            <Link to="/puntos" className="card group flex flex-col gap-2.5 p-4 sm:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">{t('ui.balance')}</span>
                <span className="text-xs font-medium text-muted">
                  {t('ui.pointsRenew', { day: weekday(points.renews_at, lang) })}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3">
                <p className="font-display text-3xl font-extrabold tracking-tight text-brand-dark tabular-nums">
                  {pointsLeft}
                  <span className="text-base font-semibold text-muted">/{allowance}</span>
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-dark tabular-nums">
                  <Icon name="star" className="h-3.5 w-3.5 text-brand" />
                  {pct}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={allowance}
                aria-valuenow={pointsLeft}
                aria-label={t('ui.balance')}
                className="h-2 w-full overflow-hidden rounded-full bg-paper-2"
              >
                <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-xs leading-snug text-muted">
                {t('offer.pointsExplainShort', {}, 'Los puntos sirven para repartir el género entre más vecinos; no tienen valor en dinero.')}
              </p>
            </Link>
          )}
        </section>
      )}

      {verifyPending && (
        <section
          role="region"
          aria-label={t('ui.verifyTitle')}
          className="flex flex-col gap-3 rounded-2xl border border-accent-fill bg-accent-soft/75 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-canvas text-accent">
              <Icon name="alert" className="h-5 w-5" />
            </span>
            <div>
              <p className="font-display text-base font-bold text-brand-dark">{t('ui.verifyTitle')}</p>
              <p className="text-sm text-muted">{t('ui.verifySub')}</p>
            </div>
          </div>
          <Link to="/verificar-edad" className="btn btn-accent shrink-0">{t('ui.verifyCta')}</Link>
        </section>
      )}

      <section aria-label={t('dash.filters')} className="space-y-3">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,15rem)]">
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              className="input !pl-10"
              placeholder={t('dash.search')}
              aria-label={t('dash.search')}
              value={qText}
              onChange={(e) => setQText(e.target.value)}
            />
          </div>
          <select className="input font-medium" value={market} onChange={(e) => setMarket(e.target.value)} aria-label={t('dash.market')}>
            <option value="">{t('dash.allMarkets')}</option>
            {Object.entries(markets).map(([id, name]) => (
              <option key={id} value={id}>{name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div className="-mx-4 flex flex-1 gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0" role="group" aria-label={t('dash.categories')}>
            <button className="chip" aria-pressed={category === ''} onClick={() => setCategory('')}>{t('dash.all')}</button>
            {categories.map((c) => (
              <button key={c} className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
                {t(`category.${c}`, {}, c)}
              </button>
            ))}
            <button
              type="button"
              className="chip"
              aria-expanded={moreOpen}
              aria-pressed={moreOpen || extraFilterCount > 0}
              onClick={() => setMoreOpen((v) => !v)}
            >
              <Icon name={moreOpen ? 'minus' : 'plus'} className="h-3.5 w-3.5" />
              {t('dash.moreFilters')}
              {extraFilterCount > 0 && (
                <span className="ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-fill px-1.5 text-xs font-extrabold text-brand-dark tabular-nums">
                  {extraFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {moreOpen && (
          <div className="card grid gap-4 p-4 sm:grid-cols-3">
            <label>
              <span className="label">{t('dash.noAllergen')}</span>
              <select className="input" value={allergen} onChange={(e) => setAllergen(e.target.value)}>
                <option value="">{t('dash.any')}</option>
                {allergens.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
            <label>
              <span className="label">{t('dash.maxPrice')}</span>
              <input
                className="input tabular-nums"
                inputMode="decimal"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="5,00"
              />
            </label>
            <div className="flex items-end justify-between gap-3">
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink">
                <input
                  type="checkbox"
                  className="h-5 w-5 rounded accent-[var(--color-brand)]"
                  checked={nowOnly}
                  onChange={(e) => setNowOnly(e.target.checked)}
                />
                {t('dash.pickupNow')}
              </label>
              {extraFilterCount > 0 && (
                <button
                  type="button"
                  className="text-xs font-semibold text-brand hover:underline"
                  onClick={() => { setAllergen(''); setMaxPrice(''); setNowOnly(false) }}
                >
                  {t('ui.clearFilters')}
                </button>
              )}
            </div>
          </div>
        )}
      </section>

      {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}

      {res.loading && !items.length && (
        <section aria-busy="true" className="space-y-4">
          <Skeleton count={3} compact />
        </section>
      )}

      {near500.length > 0 && (
        <section aria-labelledby="within500-h" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="within500-h" className="font-display text-xl font-bold text-brand-dark sm:text-2xl">{t('dash.within500')}</h2>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {t('ui.offersCount', { n: near500.length, count: near500.length })}
            </span>
          </div>
          <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 lg:mx-0 lg:scroll-px-0 lg:px-0">
            {near500.map((o) => <OfferCard key={o.id} o={o} d={decisions[o.id]} compact />)}
          </div>
        </section>
      )}

      {closing.length > 0 && (
        <section aria-labelledby="closing-h" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="closing-h" className="font-display text-xl font-bold text-brand-dark sm:text-2xl">{t('dash.closingSoon')}</h2>
            <p className="hidden text-xs font-semibold text-muted sm:block">{t('ui.swipeHint')}</p>
          </div>
          <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 lg:mx-0 lg:scroll-px-0 lg:px-0">
            {closing.map((o) => <OfferCard key={o.id} o={o} d={decisions[o.id]} compact />)}
          </div>
        </section>
      )}

      <section aria-labelledby="near-h" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2.5">
            <h2 id="near-h" className="font-display text-xl font-bold text-brand-dark sm:text-2xl">{t('dash.nearHeader')}</h2>
            {!res.loading && (
              <span className="text-xs font-semibold text-muted tabular-nums">
                {t('ui.offersCount', { n: visible.length, count: visible.length })}
              </span>
            )}
          </div>
          <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-muted">
            <span className="hidden sm:inline">{t('dash.sortBy')}</span>
            <select
              className="input !min-h-10 !w-auto min-w-44 !py-1.5 text-sm font-semibold"
              value={sort}
              aria-label={t('dash.sortBy')}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              {SORTS.map((s) => <option key={s} value={s}>{t(`dash.sort.${s}`)}</option>)}
            </select>
          </label>
        </div>

        {!res.loading && !visible.length && !res.error && (
          <EmptyState
            icon="basket"
            title={t(filtered ? 'ui.emptyTitle' : 'ui.emptyNone')}
            action={filtered ? <Button variant="secondary" onClick={clearAllFilters}>{t('ui.clearFilters')}</Button> : undefined}
          >
            {t(filtered ? 'ui.emptySub' : 'ui.emptyNoneSub')}
          </EmptyState>
        )}

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {visible.map((o) => <OfferCard key={o.id} o={o} d={decisions[o.id]} />)}
        </div>
      </section>
    </div>
  )
}

const HOW_STEPS: { key: string; fallback: string; icon: IconName }[] = [
  { key: 'ui.howItWorks1', fallback: '1. El puesto publica lo que sobra', icon: 'store' },
  { key: 'ui.howItWorks2', fallback: '2. Reservas con ahorro y puntos', icon: 'star' },
  { key: 'ui.howItWorks3', fallback: '3. Recoges con código sin desperdicio', icon: 'lock' },
]

/** Portada editorial para visitantes: propuesta clara en 5 segundos + 3 pasos. */
function AnonHero() {
  const { t } = useI18n()
  return (
    <section aria-labelledby="hero-h" className="space-y-4">
      <div className="rounded-3xl bg-brand-dark px-6 py-8 text-white sm:px-10 sm:py-11">
        <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-accent-fill">
          <Icon name="leaf" className="h-3.5 w-3.5" />
          {t('ui.heroKicker')}
        </p>
        <h1 id="hero-h" className="max-w-2xl font-display text-3xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
          {t('ui.heroTitle')}
        </h1>
        <p className="mt-3 max-w-xl text-base text-white/80 sm:text-lg">
          {t('ui.heroSub')}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/registro" className="btn btn-accent">{t('ui.signup')}</Link>
          <Link to="/entrar" className="btn border-white/25 bg-white/10 text-white hover:bg-white/20">{t('ui.enter')}</Link>
        </div>
      </div>

      <ol className="grid gap-3 sm:grid-cols-3">
        {HOW_STEPS.map((step) => (
          <li key={step.key} className="card flex items-center gap-3.5 p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-dark">
              <Icon name={step.icon} className="h-5 w-5" />
            </span>
            <p className="text-sm font-semibold leading-snug text-ink">{t(step.key, {}, step.fallback)}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
