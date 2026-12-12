import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { api } from '../api/client'
import type { Offer, OfferStatus, Order, Product, ProducerOfferInput, ProductInput, Stall } from '../api/types'
import { Badge, EmptyState, ErrorBox, Field, Notice, PageTitle, Spinner } from '../components/ui'
import { StatusBadge, orderTitle } from '../components/OrderBits'
import { Icon } from '../components/Icon'
import { LockerDepositPanel, StallDepositPin, formatSlot } from '../components/LockerDepositPanel'
import { useI18n } from '../i18n'
import { useServerTime } from '../state/servertime'
import { useLive } from '../state/live'
import { useAsync } from '../lib/hooks'
import { dateTime, madridDate, madridISO, money, timeHM } from '../lib/format'
import { productPhoto } from '../lib/photos'

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-5">
      <PageTitle>{title}</PageTitle>
      {children}
    </div>
  )
}

function offerTone(status: OfferStatus): 'ok' | 'warn' | 'bad' | 'info' {
  if (status === 'ACTIVE') return 'ok'
  if (status === 'DRAFT') return 'warn'
  if (status === 'DISCARDED' || status === 'WITHDRAWN') return 'bad'
  return 'info'
}

/** Puestos del productor (GET /producer/stalls), sus plantillas (GET /products) y ofertas vigentes (GET /offers). */
function useCatalog(stallId?: string) {
  const res = useAsync(() => api.listOffers(), [])
  const st = useAsync(() => api.producerStalls(), [])
  const pr = useAsync(() => (stallId ? api.listProducts(stallId) : Promise.resolve({ items: [] as Product[] })), [stallId])
  const offers = useMemo(() => res.data?.items ?? [], [res.data])
  const stalls = useMemo(() => st.data?.items ?? [], [st.data])
  const products = useMemo(() => pr.data?.items ?? [], [pr.data])
  return { res, st, offers, stalls, products, productsLoading: pr.loading, reloadProducts: pr.reload }
}

function useMyStall(stalls: Stall[]) {
  const [id, setId] = useState(() => {
    try { return localStorage.getItem('mc_stall') ?? '' } catch { return '' }
  })
  const current = stalls.find((s) => s.id === id)?.id ?? stalls[0]?.id ?? ''
  const set = (v: string) => {
    setId(v)
    try { localStorage.setItem('mc_stall', v) } catch { /* ignorar */ }
  }
  return [current, set] as const
}

const LAST = 'mc_last_offer'

const PHOTO_MAX_BYTES = 2 * 1024 * 1024
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

type VatRate = '4' | '10' | '21'
type FoodClass = 'REFRIGERATED' | 'AMBIENT'

export function ProducerPublish() {
  const { t, lang } = useI18n()
  const { nowMs } = useServerTime()
  const stallsRes = useAsync(() => api.producerStalls(), [])
  const [stall, setStall] = useMyStall(stallsRes.data?.items ?? [])
  const cat = useCatalog(stall)
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  // Sin plantillas en el puesto, el formulario va directamente a "producto nuevo".
  const newMode = mode === 'new' || (!cat.productsLoading && cat.products.length === 0)
  const [product, setProduct] = useState('')
  const [qty, setQty] = useState('5')
  const [price, setPrice] = useState('')
  const [profile, setProfile] = useState<'LIBRE' | 'EQUILIBRADO' | 'ESTRICTO'>('EQUILIBRADO')
  const [until, setUntil] = useState('')
  const [from, setFrom] = useState('')
  const [consume, setConsume] = useState<'TODAY' | 'BEST_BEFORE'>('TODAY')
  // Producto nuevo
  const [pName, setPName] = useState('')
  const [pUnit, setPUnit] = useState('kg')
  const [pWeight, setPWeight] = useState('')
  const [pVat, setPVat] = useState<VatRate>('10')
  const [pFood, setPFood] = useState<FoodClass>('AMBIENT')
  const [pUsual, setPUsual] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [formError, setFormError] = useState('')
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ ms: number; photoFailed: boolean } | null>(null)
  const [t0] = useState(() => Date.now())

  useEffect(() => {
    if (!photo) {
      setPhotoPreview(null)
      return
    }
    const url = URL.createObjectURL(photo)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  // Producto seleccionado: el estado manda aunque la lista aún no se haya recargado.
  const selectedId = product || cat.products[0]?.id || ''
  const prod = cat.products.find((p) => p.id === selectedId)
  const newUsualCents = pUsual.trim() ? Math.round(parseFloat(pUsual.replace(',', '.')) * 100) : null
  const ref = newMode ? (newUsualCents !== null && Number.isNaN(newUsualCents) ? null : newUsualCents) : (prod?.usual_price_cents ?? null)
  // Ventana por defecto: la de las ofertas vigentes (cierre del mercado); si no hay, 13:30-14:30.
  const dflFrom = cat.offers.length ? timeHM(cat.offers.reduce((a, o) => (o.pickup_from < a ? o.pickup_from : a), cat.offers[0].pickup_from), 'es') : '13:30'
  const dflUntil = cat.offers.length ? timeHM(cat.offers.reduce((a, o) => (o.pickup_until > a ? o.pickup_until : a), cat.offers[0].pickup_until), 'es') : '14:30'
  const priceCents = Math.round(parseFloat(price.replace(',', '.')) * 100)
  const overUsual = ref !== null && !Number.isNaN(priceCents) && priceCents > ref

  function repeat() {
    try {
      const l = JSON.parse(localStorage.getItem(LAST) ?? 'null')
      if (!l) return
      setMode('existing')
      setProduct(l.product)
      setQty(String(l.qty))
      setPrice(String(l.price))
      setProfile(l.profile)
    } catch { /* nada guardado */ }
  }

  function clearPhoto() {
    setPhoto(null)
    setFileKey((k) => k + 1)
  }

  function resetNew() {
    setPName('')
    setPWeight('')
    setPUsual('')
    clearPhoto()
  }

  function validateNew(): string {
    const name = pName.trim()
    if (name.length < 2 || name.length > 80) return t('pub.newNameLen')
    if (!pUnit.trim()) return t('pub.newUnitReq')
    if (newUsualCents !== null && Number.isNaN(newUsualCents)) return t('pub.newPrice')
    if (photo && !PHOTO_TYPES.includes(photo.type)) return t('pub.photoType')
    if (photo && photo.size > PHOTO_MAX_BYTES) return t('pub.photoTooBig')
    return ''
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setFormError('')
    if (newMode) {
      const m = validateNew()
      if (m) {
        setFormError(m)
        return
      }
    }
    setBusy(true)
    const day = madridDate(new Date(nowMs()))
    try {
      let productId = selectedId
      let refCents = ref
      let photoFailed = false
      if (newMode) {
        const input: ProductInput = {
          stall_id: stall,
          name: pName.trim(),
          unit: pUnit.trim(),
          unit_weight_g: pWeight.trim() ? parseInt(pWeight, 10) : null,
          vat_rate: parseInt(pVat, 10) as 4 | 10 | 21,
          allergens: [],
          food_class: pFood,
          usual_price_cents: newUsualCents,
        }
        const created = await api.producerCreateProduct(input)
        productId = created.id
        refCents = newUsualCents
        if (photo) {
          try { await api.producerUploadProductPhoto(created.id, photo) } catch { photoFailed = true }
        }
        // Tras crear el producto, pasa a "existente" con él seleccionado: si la oferta falla, reintentar no lo duplica.
        setMode('existing')
        setProduct(created.id)
        resetNew()
        cat.reloadProducts()
      }
      const body: ProducerOfferInput = {
        stall_id: stall,
        product_id: productId,
        qty_total: parseInt(qty, 10),
        price_cents: priceCents,
        reference_price_cents: refCents ?? undefined,
        pickup_from: madridISO(day, from || dflFrom),
        pickup_until: madridISO(day, until || dflUntil),
        consume_by: consume,
        profile,
        publish: true,
      }
      await api.producerCreateOffer(body)
      try { localStorage.setItem(LAST, JSON.stringify({ product: productId, qty, price, profile })) } catch { /* ignorar */ }
      setDone({ ms: Date.now() - t0, photoFailed })
    } catch (x) {
      setErr(x)
    } finally {
      setBusy(false)
    }
  }

  if (cat.res.loading || stallsRes.loading) return <Shell title={t('pub.title')}><Spinner /></Shell>
  return (
    <Shell title={t('pub.title')}>
      <div className="max-w-2xl space-y-4">
        {done && <Notice icon="check">{t('pub.done', { s: Math.round(done.ms / 1000) })}</Notice>}
        {done?.photoFailed && <Notice icon="alert" tone="warn">{t('pub.photoFailed')}</Notice>}
        {!cat.stalls.length && <Notice icon="alert" tone="warn">{t('pub.noStalls')}</Notice>}

        <form onSubmit={submit} className="card space-y-6 p-5 sm:p-7">
          {!!err && <ErrorBox error={err} />}
          {!!formError && <Notice icon="alert" tone="bad">{formError}</Notice>}

          <div className="space-y-4">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-muted">
              {t('pub.sectionProduct')}
            </h2>

            {cat.stalls.length > 1 && (
              <Field label={t('pub.stall')}>
                <select className="input" value={stall} onChange={(e) => setStall(e.target.value)}>
                  {cat.stalls.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
            )}

            <div role="group" aria-labelledby="mode-l" className="space-y-2">
              <span className="label" id="mode-l">{t('pub.product')}</span>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="chip" aria-pressed={!newMode} disabled={!cat.products.length} onClick={() => setMode('existing')}>
                  {t('pub.modeExisting')}
                </button>
                <button type="button" className="chip" aria-pressed={newMode} onClick={() => setMode('new')}>
                  {t('pub.modeNew')}
                </button>
              </div>
            </div>

            {newMode ? (
              <div className="space-y-4 rounded-2xl border border-line bg-paper/60 p-4 sm:p-5">
                <Field label={t('pub.newName')}>
                  <input className="input" required minLength={2} maxLength={80} value={pName} onChange={(e) => setPName(e.target.value)} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t('pub.newUnit')}>
                    <input className="input" required maxLength={20} value={pUnit} onChange={(e) => setPUnit(e.target.value)} />
                  </Field>
                  <Field label={t('pub.newWeight')}>
                    <input className="input tabular" inputMode="numeric" value={pWeight} onChange={(e) => setPWeight(e.target.value)} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t('pub.newVat')}>
                    <select className="input tabular" value={pVat} onChange={(e) => setPVat(e.target.value as VatRate)}>
                      <option value="4">4 %</option>
                      <option value="10">10 %</option>
                      <option value="21">21 %</option>
                    </select>
                  </Field>
                  <Field label={t('pub.newFood')}>
                    <select className="input" value={pFood} onChange={(e) => setPFood(e.target.value as FoodClass)}>
                      <option value="REFRIGERATED">{t('pub.newRefrigerated')}</option>
                      <option value="AMBIENT">{t('pub.newAmbient')}</option>
                    </select>
                  </Field>
                  <Field label={t('pub.newUsual')}>
                    <input className="input tabular" inputMode="decimal" value={pUsual} onChange={(e) => setPUsual(e.target.value)} placeholder="2,50" />
                  </Field>
                </div>
                <div className="space-y-3">
                  <Field label={t('pub.newPhoto')} hint={t('pub.photoHint')}>
                    <input
                      key={fileKey}
                      className="input file:mr-3 file:rounded-full file:border-0 file:bg-brand/15 file:px-3.5 file:py-1.5 file:text-sm file:font-semibold file:text-brand hover:file:bg-brand/25"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
                    />
                  </Field>
                  {photoPreview && photo && (
                    <div className="flex items-center gap-4 rounded-2xl border border-line bg-canvas p-3">
                      <img
                        src={photoPreview}
                        alt={t('pub.photoPreview')}
                        className="h-16 w-20 shrink-0 rounded-xl border border-line object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">{photo.name}</p>
                        <p className="text-xs text-muted tabular">{Math.max(1, Math.round(photo.size / 1024))} KB</p>
                      </div>
                      <button type="button" className="btn btn-ghost !min-h-10 !px-3 text-sm" onClick={clearPhoto}>
                        <Icon name="x" className="h-4 w-4" /> {t('pub.removePhoto')}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <Field label={t('pub.product')}>
                    <select className="input" required value={selectedId} onChange={(e) => setProduct(e.target.value)}>
                      {cat.products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </Field>
                </div>
                <button type="button" className="btn btn-secondary shrink-0" onClick={repeat}>
                  <Icon name="refresh" className="h-4 w-4" /> {t('pub.repeat')}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4 border-t border-line pt-6">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-muted">
              {t('pub.sectionOffer')}
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('pub.qty')}>
                <input className="input tabular" inputMode="numeric" required value={qty} onChange={(e) => setQty(e.target.value)} />
              </Field>
              <Field label={t('pub.price')} hint={ref !== null ? t('pub.usual', { p: money(ref, lang) }) : undefined}>
                <input className="input tabular" inputMode="decimal" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="2,50" />
              </Field>
            </div>

            {overUsual && <Notice icon="alert" tone="warn">{t('pub.overUsual')}</Notice>}

            <div role="group" aria-labelledby="prof-l" className="space-y-2">
              <span className="label" id="prof-l">{t('pub.profile')}</span>
              <div className="flex flex-wrap gap-2">
                {(['LIBRE', 'EQUILIBRADO', 'ESTRICTO'] as const).map((p) => (
                  <button type="button" key={p} className="chip" aria-pressed={profile === p} onClick={() => setProfile(p)}>
                    {t(`profile.${p}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Field label={t('pub.from')}>
                <input className="input tabular" type="time" value={from || dflFrom} onChange={(e) => setFrom(e.target.value)} />
              </Field>
              <Field label={t('pub.until')}>
                <input className="input tabular" type="time" value={until || dflUntil} onChange={(e) => setUntil(e.target.value)} />
              </Field>
              <Field label={t('pub.consume')}>
                <select className="input" value={consume} onChange={(e) => setConsume(e.target.value as 'TODAY' | 'BEST_BEFORE')}>
                  <option value="TODAY">{t('offer.consumeToday')}</option>
                  <option value="BEST_BEFORE">{t('offer.bestBefore')}</option>
                </select>
              </Field>
            </div>
          </div>

          <button
            className="btn !min-h-14 w-full bg-[#f5b82e] text-base font-extrabold text-[#061522] shadow-[0_6px_24px_rgba(245,184,46,0.28)] hover:bg-[#ffc745]"
            disabled={busy || !stall || (!newMode && !selectedId)}
          >
            <Icon name="plus" className="h-5 w-5" /> {t('pub.publish')}
          </button>
        </form>
      </div>
    </Shell>
  )
}

export function ProducerOrders() {
  const { t, lang } = useI18n()
  const res = useAsync(() => api.producerOrders(), [])
  const [err, setErr] = useState<unknown>(null)
  const [busy, setBusy] = useState('')
  const [filter, setFilter] = useState<'todo' | 'all'>('todo')
  const [depositOrder, setDepositOrder] = useState<Order | null>(null)
  const [depositBusy, setDepositBusy] = useState(false)
  const [recentDeposited, setRecentDeposited] = useState<Order[]>([])
  useLive('order.updated', res.reload)
  useLive('reconnect', res.reload)

  async function act(o: Order, kind: 'accept' | 'reject') {
    setBusy(o.id)
    setErr(null)
    try {
      await (kind === 'accept' ? api.producerAccept(o.id) : api.producerReject(o.id))
    } catch (e) {
      setErr(e)
    } finally {
      setBusy('')
      res.reload()
    }
  }

  async function confirmDeposit() {
    if (!depositOrder) return
    setDepositBusy(true)
    setErr(null)
    try {
      const updated = await api.producerDeposit(depositOrder.id)
      setDepositOrder(updated)
      setRecentDeposited((prev) => [updated, ...prev.filter((x) => x.id !== updated.id)].slice(0, 4))
      res.reload()
    } catch (e) {
      setErr(e)
    } finally {
      setDepositBusy(false)
    }
  }

  const all = res.data?.items ?? []
  const todoCount = all.filter((o) => o.status === 'PAID' || o.status === 'PREPARING').length
  const items = (filter === 'todo' ? all.filter((o) => o.status === 'PAID' || o.status === 'PREPARING') : all)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <Shell title={t('prod.orders')}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="chip tabular" aria-pressed={filter === 'todo'} onClick={() => setFilter('todo')}>
          {t('prod.toDo')} {todoCount > 0 ? `(${todoCount})` : ''}
        </button>
        <button type="button" className="chip tabular" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          {t('dash.all')} ({all.length})
        </button>
      </div>
      {!!err && <ErrorBox error={err} />}
      {res.loading && <Spinner />}
      {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}
      {!res.loading && !items.length && <EmptyState icon="bag" title={t('prod.noOrders')} />}
      <ul className="space-y-3.5">
        {items.map((o) => {
          const slot = o.locker?.slot
          const showPin = Boolean(slot && (o.status === 'PREPARING' || o.status === 'IN_LOCKER'))
          return (
            <li
              key={o.id}
              className={`card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between ${
                o.status === 'PREPARING'
                  ? 'border-[#f5b82e]/35'
                  : o.status === 'IN_LOCKER'
                    ? 'border-[#34d399]/35'
                    : ''
              }`}
            >
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge s={o.status} />
                  <span className="text-xs font-medium text-muted tabular">{dateTime(o.created_at, lang)}</span>
                </div>
                <p className="font-display text-lg font-extrabold text-brand-dark">{orderTitle(o)}</p>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted tabular">
                  <span className="font-bold text-ink">{money(o.total_cents, lang)}</span>
                  <span>·</span>
                  <span>{t('order.pickupUntil', { to: timeHM(o.pickup_until, lang) })}</span>
                  {o.locker && !showPin && (
                    <>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-medium text-brand-dark">
                        <Icon name="lock" className="h-3.5 w-3.5" /> {t('prod.slot', { n: o.locker.slot })}
                      </span>
                    </>
                  )}
                </p>
                {showPin && (
                  <StallDepositPin
                    orderId={o.id}
                    slot={slot}
                    marketName={o.locker?.market_name}
                    status={o.status}
                  />
                )}
              </div>

              {o.status === 'PAID' && (
                <div className="flex flex-wrap gap-2.5 sm:shrink-0">
                  <button
                    type="button"
                    className="btn !min-h-12 bg-[#f5b82e] px-5 font-extrabold text-[#061522] shadow-[0_6px_20px_rgba(245,184,46,0.24)] hover:bg-[#ffc745]"
                    disabled={busy === o.id}
                    onClick={() => void act(o, 'accept')}
                  >
                    <Icon name="lock" className="h-4 w-4" />
                    {t('prod.acceptAssign')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger !min-h-12"
                    disabled={busy === o.id}
                    onClick={() => void act(o, 'reject')}
                  >
                    {t('prod.reject')}
                  </button>
                </div>
              )}

              {o.status === 'PREPARING' && (
                <div className="sm:shrink-0">
                  <button
                    type="button"
                    className="btn !min-h-12 w-full bg-[#f5b82e] px-5 font-extrabold text-[#061522] shadow-[0_6px_22px_rgba(245,184,46,0.26)] hover:bg-[#ffc745] sm:w-auto"
                    disabled={busy === o.id}
                    onClick={() => {
                      setErr(null)
                      setDepositOrder(o)
                    }}
                  >
                    <Icon name="box" className="h-4 w-4" />
                    {slot ? t('prod.depositSlot', { n: formatSlot(slot) }) : t('prod.deposit')}
                  </button>
                </div>
              )}

              {o.status === 'IN_LOCKER' && slot && (
                <div className="sm:shrink-0">
                  <button
                    type="button"
                    className="btn !min-h-11 w-full border border-[#34d399]/40 bg-[#34d399]/12 px-4 text-sm font-bold text-[#34d399] hover:bg-[#34d399]/22 sm:w-auto"
                    onClick={() => setDepositOrder(o)}
                  >
                    <Icon name="check" className="h-4 w-4" />
                    {t('prod.viewLockerSlot', { n: formatSlot(slot) })}
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      {filter === 'todo' && recentDeposited.length > 0 && (
        <div className="rounded-2xl border border-[#34d399]/30 bg-[#34d399]/8 p-4">
          <p className="mb-2.5 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#34d399]">
            <Icon name="check" className="h-4 w-4" />
            {t('prod.recentlyDeposited')}
          </p>
          <div className="flex flex-wrap gap-2">
            {recentDeposited.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setDepositOrder(o)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#34d399]/35 bg-canvas/85 px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-[#34d399]"
              >
                <span className="font-mono font-bold text-[#34d399]">#{formatSlot(o.locker?.slot)}</span>
                <span className="max-w-[200px] truncate">{orderTitle(o)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {depositOrder && (
        <LockerDepositPanel
          order={depositOrder}
          mode={depositOrder.status === 'IN_LOCKER' ? 'IN_LOCKER' : 'PREPARING'}
          busy={depositBusy}
          onConfirmDeposit={confirmDeposit}
          onClose={() => setDepositOrder(null)}
        />
      )}
    </Shell>
  )
}

function OfferRow({ o, onChanged }: { o: Offer; onChanged: () => void }) {
  const { t, lang } = useI18n()
  const [edit, setEdit] = useState(false)
  const [price, setPrice] = useState(String(o.price_cents / 100).replace('.', ','))
  const [qty, setQty] = useState(String(o.qty_total))
  const [err, setErr] = useState<unknown>(null)
  const thumb = o.product.photo_url || productPhoto(o.product.name)

  async function save() {
    setErr(null)
    try {
      await api.producerUpdateOffer(o.id, {
        price_cents: Math.round(parseFloat(price.replace(',', '.')) * 100),
        qty_total: parseInt(qty, 10),
      })
      setEdit(false)
      onChanged()
    } catch (e) {
      setErr(e)
    }
  }

  async function withdraw() {
    setErr(null)
    try {
      await api.producerWithdraw(o.id)
      onChanged()
    } catch (e) {
      setErr(e)
    }
  }

  return (
    <li className="card space-y-3 p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5">
          {thumb ? (
            <img
              src={thumb}
              alt={o.product.name}
              className="h-14 w-14 shrink-0 rounded-2xl border border-line object-cover"
              loading="lazy"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-paper text-brand">
              <Icon name="basket" className="h-6 w-6" />
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate font-display text-base font-bold text-brand-dark">{o.product.name}</p>
              <Badge tone={offerTone(o.status)}>{t(`offerStatus.${o.status}`, {}, o.status)}</Badge>
            </div>
            <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted tabular">
              <span className="font-bold text-ink">{money(o.price_cents, lang)}</span>
              <span>·</span>
              <span>{t('offer.left', { n: o.qty_available, count: o.qty_available })} / {o.qty_total}</span>
              <span>·</span>
              <span>{timeHM(o.pickup_from, lang)}–{timeHM(o.pickup_until, lang)}</span>
            </p>
          </div>
        </div>

        {!edit && (
          <div className="flex flex-wrap gap-2 sm:shrink-0">
            {o.status === 'DRAFT' && (
              <>
                <button
                  type="button"
                  className="btn btn-primary !min-h-10 !px-4 text-sm"
                  onClick={async () => {
                    setErr(null)
                    try { await api.producerPublish(o.id); onChanged() } catch (e) { setErr(e) }
                  }}
                >
                  {t('prod.publishDraft')}
                </button>
                <button
                  type="button"
                  className="btn btn-danger !min-h-10 !px-4 text-sm"
                  onClick={async () => {
                    setErr(null)
                    try { await api.producerDeleteDraft(o.id); onChanged() } catch (e) { setErr(e) }
                  }}
                >
                  {t('prod.deleteDraft')}
                </button>
              </>
            )}
            {o.status === 'ACTIVE' && (
              <>
                <button type="button" className="btn btn-secondary !min-h-10 !px-4 text-sm" onClick={() => setEdit(true)}>
                  {t('common.edit')}
                </button>
                <button type="button" className="btn btn-danger !min-h-10 !px-4 text-sm" onClick={withdraw}>
                  {t('prod.withdraw')}
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {!!err && <ErrorBox error={err} />}

      {edit && (
        <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
          <Field label={t('pub.price')}>
            <input className="input !w-32 tabular" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label={t('pub.qty')}>
            <input className="input !w-28 tabular" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <button type="button" className="btn btn-primary !min-h-11" onClick={save}>{t('common.save')}</button>
          <button type="button" className="btn btn-secondary !min-h-11" onClick={() => setEdit(false)}>{t('common.cancel')}</button>
        </div>
      )}
    </li>
  )
}

export function ProducerOffers() {
  const { t } = useI18n()
  const stallsRes = useAsync(() => api.producerStalls(), [])
  const [stall] = useMyStall(stallsRes.data?.items ?? [])
  const own = useAsync(() => api.producerListOffers(), [])
  useLive('offer.updated', own.reload)
  const mine = (own.data?.items ?? []).filter((o) => !stall || o.stall.id === stall)
  return (
    <Shell title={t('prod.offers')}>
      {own.loading && <Spinner />}
      {!!own.error && <ErrorBox error={own.error} onRetry={own.reload} />}
      {!own.loading && !mine.length && <EmptyState icon="basket" title={t('prod.noOffers')} />}
      <ul className="space-y-3">
        {mine.map((o) => <OfferRow key={o.id} o={o} onChanged={own.reload} />)}
      </ul>
    </Shell>
  )
}

export function ProducerPayouts() {
  const { t, lang } = useI18n()
  const res = useAsync(() => api.producerPayouts(), [])
  return (
    <Shell title={t('prod.payouts')}>
      {res.loading && <Spinner />}
      {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}
      {res.data && !res.data.items.length && <EmptyState icon="euro" title={t('prod.noPayouts')} />}
      <ul className="space-y-3">
        {res.data?.items.map((p) => (
          <li key={p.id} className="card flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <p className="font-display text-2xl font-extrabold text-brand-dark tabular">{money(p.amount_cents, lang)}</p>
                <Badge icon={p.status === 'PAID' ? 'check' : 'clock'} tone={p.status === 'PAID' ? 'ok' : 'warn'}>
                  {t(`payout.${p.status}`, {}, p.status)}
                </Badge>
              </div>
              <p className="text-sm text-muted tabular">
                {p.period_from} → {p.period_to}
              </p>
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-muted tabular">
              <span>
                {t('payout.gross')}: <strong className="font-semibold text-ink">{money(p.gross_cents ?? 0, lang)}</strong>
              </span>
              <span>
                {t('payout.commission')}: <strong className="font-semibold text-ink">{money(p.commission_cents ?? 0, lang)}</strong>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </Shell>
  )
}
