import { useState, type FormEvent, type ReactNode } from 'react'
import { API_BASE, ApiError, api } from '../api/client'
import type { Guardrails, Metrics } from '../api/types'
import { Badge, EmptyState, ErrorBox, Field, Notice, PageTitle, Spinner } from '../components/ui'
import { Icon, type IconName } from '../components/Icon'
import { useI18n } from '../i18n'
import { useAsync } from '../lib/hooks'
import { dateTime, money } from '../lib/format'

function Shell({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="space-y-6">
      <PageTitle sub={sub}>{title}</PageTitle>
      {children}
    </div>
  )
}

function pct(n: number | undefined): string {
  return n === undefined || n === null ? '–' : `${Math.round(n * 100)} %`
}

function kg(n: number, lang: string): string {
  return `${new Intl.NumberFormat(lang === 'va' ? 'ca-ES' : 'es-ES', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(n)} kg`
}

function HeroStat({ label, value, icon, accent = false }: { label: string; value: string; icon: IconName; accent?: boolean }) {
  return (
    <div className="card flex flex-col justify-between gap-4 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{label}</p>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
            accent ? 'bg-accent-soft text-accent' : 'bg-brand-soft text-brand'
          }`}
        >
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <p className="font-display text-3xl font-extrabold tracking-tight text-brand-dark tabular-nums sm:text-4xl">
        {value}
      </p>
    </div>
  )
}

function SecondaryStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3.5 sm:px-5 sm:py-4">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="font-display text-xl font-bold text-ink tabular-nums">{value}</p>
    </div>
  )
}

function Heatmap({ m }: { m: Metrics }) {
  const { t } = useI18n()
  const cells = m.heatmap ?? []
  if (!cells.length) return null
  const max = Math.max(1, ...cells.map((c) => c.orders ?? 0))
  const hours = Array.from(new Set(cells.map((c) => c.hour ?? 0))).sort((a, b) => a - b)
  const get = (d: number, h: number) => cells.find((c) => c.weekday === d && c.hour === h)?.orders ?? 0
  const legendSteps = [0, 0.25, 0.5, 0.75, 1]

  return (
    <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="hm-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="hm-h" className="font-display text-lg font-bold text-brand-dark">
          {t('adm.heatmap')}
        </h2>
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted" aria-hidden="true">
          <span>{t('adm.heatmapLess')}</span>
          {legendSteps.map((ratio, idx) => (
            <span
              key={idx}
              className="h-3.5 w-3.5 rounded-sm border border-line/60"
              style={{
                background: ratio === 0 ? 'var(--color-paper)' : `rgba(15, 76, 117, ${0.14 + 0.82 * ratio})`,
              }}
            />
          ))}
          <span>{t('adm.heatmapMore')}</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <table className="w-full min-w-[420px] border-separate border-spacing-1.5 text-center text-sm">
          <thead>
            <tr>
              <th scope="col" className="w-12 pb-1 text-left">
                <span className="sr-only">{t('adm.day')}</span>
              </th>
              {hours.map((h) => (
                <th key={h} scope="col" className="pb-1 text-xs font-semibold text-muted tabular-nums">
                  {h}h
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <tr key={d}>
                <th scope="row" className="pr-2 text-left text-xs font-semibold text-muted">
                  {t(`adm.wd.${d}`)}
                </th>
                {hours.map((h) => {
                  const v = get(d, h)
                  const ratio = v / max
                  const bg = v === 0 ? 'var(--color-paper)' : `rgba(15, 76, 117, ${0.12 + 0.84 * ratio})`
                  const fg = v === 0 ? 'var(--color-muted)' : ratio > 0.48 ? '#ffffff' : 'var(--color-brand-dark)'
                  return (
                    <td
                      key={h}
                      className="h-10 min-w-[2.5rem] rounded-md text-xs font-semibold tabular-nums transition-colors"
                      style={{ background: bg, color: fg }}
                    >
                      {v}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

const CSV_EXPORTS = [
  { key: 'impact', labelKey: 'adm.csvImpact' },
  { key: 'offers_by_day', labelKey: 'adm.csvOffers' },
  { key: 'sellthrough', labelKey: 'adm.csvSellthrough' },
] as const

export function AdminMetrics() {
  const { t, lang } = useI18n()
  const res = useAsync(() => api.adminMetrics(), [])
  const m = res.data

  return (
    <Shell title={t('adm.title')}>
      {res.loading && <Spinner />}
      {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}

      {m && (
        <div className="space-y-6">
          <section aria-label={t('adm.heroSection')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <HeroStat label={t('adm.kgRescued')} value={kg(m.kg_rescued ?? 0, lang)} icon="basket" />
            <HeroStat label={t('adm.kgDonated')} value={kg(m.kg_donated ?? 0, lang)} icon="box" />
            {m.co2_avoided_kg != null ? (
              <HeroStat label={t('adm.co2')} value={kg(m.co2_avoided_kg, lang)} icon="leaf" />
            ) : (
              <HeroStat label={t('adm.sellThrough')} value={pct(m.sell_through)} icon="chart" />
            )}
            <HeroStat label={t('adm.revenue')} value={money(m.producer_revenue_cents ?? 0, lang)} icon="euro" accent />
          </section>

          <section
            aria-label={t('adm.opsSection')}
            className="overflow-hidden rounded-2xl border border-line bg-canvas"
          >
            <div className="grid grid-cols-2 divide-y divide-line sm:grid-cols-3 lg:grid-cols-5 lg:divide-x lg:divide-y-0">
              {m.co2_avoided_kg != null ? (
                <SecondaryStat label={t('adm.sellThrough')} value={pct(m.sell_through)} />
              ) : (
                <SecondaryStat label={t('adm.co2')} value={t('adm.na')} />
              )}
              <SecondaryStat label={t('adm.soldOut')} value={pct(m.sold_out_rate)} />
              <SecondaryStat label={t('adm.noShow')} value={pct(m.no_show_rate)} />
              <SecondaryStat label={t('adm.denial')} value={pct(m.points_denial_rate)} />
              <div className="col-span-2 sm:col-span-1">
                <SecondaryStat label={t('adm.lockerUse')} value={pct(m.locker_utilization)} />
              </div>
            </div>
          </section>

          <Heatmap m={m} />
        </div>
      )}

      <section className="card space-y-4 p-5 sm:p-6" aria-labelledby="od-h">
        <div>
          <h2 id="od-h" className="font-display text-lg font-bold text-brand-dark">
            {t('adm.openData')}
          </h2>
          <p className="text-sm text-muted">{t('adm.openDataSub')}</p>
        </div>
        <ul className="grid gap-3 md:grid-cols-3">
          {CSV_EXPORTS.map(({ key, labelKey }) => (
            <li
              key={key}
              className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper/60 px-4 py-3.5"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{t(labelKey)}</p>
                <p className="truncate font-mono text-xs text-muted">{key}.csv</p>
              </div>
              <a
                className="btn btn-secondary !min-h-10 shrink-0 !px-3.5 text-sm"
                href={`${API_BASE}/open-data/${key}.csv`}
                download
                aria-label={`${t('adm.downloadCsv')} ${key}.csv`}
              >
                <Icon name="download" className="h-4 w-4" />
                <span>CSV</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  )
}

export function AdminGuardrails() {
  const { t } = useI18n()
  const [g, setG] = useState({
    max_points_per_unit: '',
    max_units_per_user: '',
    max_price_ratio: '',
    weekly_allowance: '',
    min_open_data_cell: '',
  })
  const [err, setErr] = useState<unknown>(null)
  const [ok, setOk] = useState(false)
  const fields = Object.keys(g) as (keyof typeof g)[]

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setOk(false)
    const body: Guardrails = {}
    for (const k of fields) {
      const raw = g[k].trim().replace(',', '.')
      if (raw === '') continue
      ;(body as Record<string, number>)[k] = k === 'max_price_ratio' ? parseFloat(raw) : parseInt(raw, 10)
    }
    try {
      const r = await api.adminGuardrails(body)
      setG((s) => ({ ...s, ...Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v == null ? '' : String(v)])) }))
      setOk(true)
    } catch (x) {
      setErr(x)
    }
  }

  return (
    <Shell title={t('adm.guardrails')}>
      <form onSubmit={submit} className="card max-w-2xl space-y-5 p-5 sm:p-7">
        <Notice>{t('adm.guardHint')}</Notice>
        {!!err && <ErrorBox error={err} />}
        {ok && <Notice icon="check">{t('common.saved')}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map((k) => (
            <Field key={k} label={t(`adm.g.${k}`)}>
              <input
                className="input tabular"
                inputMode="decimal"
                value={g[k]}
                onChange={(e) => setG((s) => ({ ...s, [k]: e.target.value }))}
              />
            </Field>
          ))}
        </div>
        <div className="pt-1">
          <button className="btn btn-primary w-full sm:w-auto sm:min-w-44">{t('common.save')}</button>
        </div>
      </form>
    </Shell>
  )
}

export function AdminStalls() {
  const { t } = useI18n()
  const offers = useAsync(() => api.listOffers(), [])
  const markets = new Map<string, string>()
  for (const o of offers.data?.items ?? []) markets.set(o.stall.market_id, o.stall.market_name ?? o.stall.market_id)
  const [market, setMarket] = useState('')
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [owner, setOwner] = useState('')
  const [err, setErr] = useState<unknown>(null)
  const [ok, setOk] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErr(null)
    setOk('')
    try {
      const s = await api.adminCreateStall({
        market_id: market || [...markets.keys()][0],
        name,
        category,
        owner_user_id: owner || undefined,
      })
      setOk(s.name)
      setName('')
    } catch (x) {
      setErr(x)
    }
  }

  return (
    <Shell title={t('adm.stalls')}>
      <form onSubmit={submit} className="card max-w-2xl space-y-5 p-5 sm:p-7">
        {!!err && <ErrorBox error={err} />}
        {ok && <Notice icon="check">{t('adm.stallCreated', { name: ok })}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('dash.market')}>
            <select className="input" value={market} onChange={(e) => setMarket(e.target.value)}>
              {[...markets].map(([id, n]) => <option key={id} value={id}>{n}</option>)}
            </select>
          </Field>
          <Field label={t('adm.stallName')}>
            <input className="input" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label={t('adm.stallCategory')}>
            <input className="input" required value={category} onChange={(e) => setCategory(e.target.value)} />
          </Field>
          <Field label={t('adm.owner')} hint={t('adm.ownerHint')}>
            <input className="input" value={owner} onChange={(e) => setOwner(e.target.value)} />
          </Field>
        </div>
        <div className="pt-1">
          <button className="btn btn-primary w-full sm:w-auto sm:min-w-44">{t('adm.createStall')}</button>
        </div>
      </form>
    </Shell>
  )
}

export function AdminDonations() {
  const { t, lang } = useI18n()
  const res = useAsync(() => api.adminDonations(), [])
  return (
    <Shell title={t('adm.donations')}>
      {res.loading && <Spinner />}
      {!!res.error && <ErrorBox error={res.error} onRetry={res.reload} />}
      {res.data && !res.data.items.length && <EmptyState icon="box" title={t('adm.noDonations')} />}
      <ul className="space-y-3">
        {res.data?.items.map((d) => (
          <li key={d.id} className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-display text-base font-bold text-brand-dark">
                  {d.product_name ?? d.offer_id.slice(0, 8)}
                </p>
                <span className="rounded-full bg-paper-2 px-2.5 py-0.5 text-xs font-semibold text-ink tabular">
                  {t('adm.donQty', { n: d.qty })}
                </span>
              </div>
              <p className="text-sm text-muted tabular">
                {d.charity_name ?? d.charity_id.slice(0, 8)} · {dateTime(d.created_at, lang)}
              </p>
            </div>
            <Badge
              icon={d.status === 'COMPLETED' ? 'check' : 'clock'}
              tone={d.status === 'COMPLETED' ? 'ok' : 'info'}
            >
              {t(`adm.donStatus.${d.status}`)}
            </Badge>
          </li>
        ))}
      </ul>
    </Shell>
  )
}

export function AdminQuality() {
  const { t, lang } = useI18n()
  const res = useAsync(() => api.adminQuality(), [])
  const noLayers = res.error instanceof ApiError && res.error.status === 503
  return (
    <Shell title={t('adm.quality')}>
      <div className="max-w-2xl space-y-4">
        {res.loading && <Spinner />}
        {noLayers && <Notice icon="alert" tone="warn">{t('adm.qNoLayers')}</Notice>}
        {!!res.error && !noLayers && <ErrorBox error={res.error} onRetry={res.reload} />}
        {res.data?.ok && <Notice icon="check">{t('adm.qOk')}</Notice>}
        {res.data && !res.data.ok && (
          <div className="space-y-3">
            <Notice icon="alert" tone="bad">{t('adm.qFail')}</Notice>
            <ul className="space-y-2.5">
              {res.data.failures.map((f, i) => (
                <li key={i} className="card space-y-1 p-4">
                  <div className="flex items-center gap-2">
                    <Badge icon="x" tone="bad">{f.test}</Badge>
                  </div>
                  <p className="text-sm text-muted">{f.detail}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {res.data && (
            <p className="text-sm text-muted tabular">{t('adm.qChecked', { d: dateTime(res.data.checked_at, lang) })}</p>
          )}
          <button type="button" className="btn btn-secondary" onClick={res.reload}>
            <Icon name="refresh" className="h-4 w-4" /> {t('common.retry')}
          </button>
        </div>
      </div>
    </Shell>
  )
}
