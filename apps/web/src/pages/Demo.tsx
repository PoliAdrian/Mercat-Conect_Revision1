import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { Badge, ErrorBox, Notice, PageTitle } from '../components/ui'
import { Icon } from '../components/Icon'
import { useI18n } from '../i18n'
import { useServerTime } from '../state/servertime'
import { usePresentation } from '../state/presentation'
import { madridDate, madridISO } from '../lib/format'

const JUMPS = ['11:30', '12:30', '13:00', '13:45', '15:00']
const LEVELS = {
  low: { scenario: 'steady', buyers: 5 },
  mid: { scenario: 'steady', buyers: 40 },
  high: { scenario: 'peak', buyers: 200 },
} as const

export function DemoPage() {
  const { t, lang } = useI18n()
  const { nowMs, sync, demoMode, paused } = useServerTime()
  const { techMode, toggleTechMode } = usePresentation()
  const [err, setErr] = useState<unknown>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  async function run(fn: () => Promise<string | void>) {
    setBusy(true)
    setErr(null)
    setMsg('')
    try {
      setMsg((await fn()) ?? '')
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  const setClock = (hm: string) =>
    run(async () => {
      const day = madridDate(new Date(nowMs()))
      const r = await api.demoClock({ set: madridISO(day, hm) })
      await sync(r.now, r.paused)
    })

  const advance = () =>
    run(async () => {
      const r = await api.demoClock({ advance_seconds: 600 })
      await sync(r.now, r.paused)
    })

  const togglePause = () =>
    run(async () => {
      const r = await api.demoClock({ paused: !paused })
      await sync(r.now, r.paused)
    })

  const simulate = (lvl: keyof typeof LEVELS) =>
    run(async () => {
      const r = await api.demoSimulate({ ...LEVELS[lvl] })
      return t('demo.simResult', { a: r.attempted ?? 0, h: r.held ?? 0, d: r.denied ?? 0 })
    })

  const reset = () =>
    run(async () => {
      await api.demoReset()
      setConfirmReset(false)
      await sync()
      return t('demo.resetDone')
    })

  const clearOffers = () =>
    run(async () => {
      await api.demoClearOffers()
      setConfirmClear(false)
      return t('demo.clearDone')
    })

  const formattedNow = new Intl.DateTimeFormat(lang === 'va' ? 'ca-ES' : 'es-ES', {
    dateStyle: 'short',
    timeStyle: 'medium',
    timeZone: 'Europe/Madrid',
  }).format(nowMs())

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle sub={t('demo.sub')}>{t('demo.title')}</PageTitle>
        <button
          type="button"
          className="chip"
          aria-pressed={techMode}
          onClick={toggleTechMode}
        >
          <Icon name="tool" className="h-4 w-4" />
          {techMode ? t('demo.techModeOn') : t('demo.clientMode')}
        </button>
      </div>

      {!demoMode && <Notice icon="alert" tone="warn">{t('demo.off')}</Notice>}
      {!!err && <ErrorBox error={err} />}
      {msg && <Notice icon="check">{msg}</Notice>}

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card flex flex-col justify-between gap-4 p-5 sm:p-6" aria-labelledby="clk-h">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 id="clk-h" className="flex items-center gap-2 font-display text-lg font-bold text-brand-dark">
                <Icon name="clock" className="h-5 w-5 text-brand" /> {t('demo.clock')}
              </h2>
              {paused && <Badge tone="warn">{t('demo.paused')}</Badge>}
            </div>
            <p className="font-display text-2xl font-extrabold text-brand-dark tabular sm:text-3xl" aria-live="polite">
              {formattedNow}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {JUMPS.map((hm) => (
              <button
                key={hm}
                type="button"
                className="btn btn-secondary !min-h-10 !px-4 text-sm tabular"
                disabled={busy}
                onClick={() => setClock(hm)}
              >
                {hm}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-secondary !min-h-10 !px-4 text-sm tabular"
              disabled={busy}
              onClick={advance}
            >
              +10 min
            </button>
            <button
              type="button"
              className="btn btn-ghost !min-h-10 !px-4 text-sm"
              disabled={busy}
              onClick={togglePause}
              aria-pressed={paused}
            >
              {paused ? t('demo.resume') : t('demo.pause')}
            </button>
          </div>
        </section>

        <section className="card flex flex-col justify-between gap-4 p-5 sm:p-6" aria-labelledby="sim-h">
          <div className="space-y-1.5">
            <h2 id="sim-h" className="flex items-center gap-2 font-display text-lg font-bold text-brand-dark">
              <Icon name="user" className="h-5 w-5 text-brand" /> {t('demo.demand')}
            </h2>
            <p className="text-sm text-muted">{t('demo.demandHint')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(['low', 'mid', 'high'] as const).map((l) => (
              <button
                key={l}
                type="button"
                className="btn btn-primary !min-h-11 flex-1 !px-4 text-sm"
                disabled={busy}
                onClick={() => simulate(l)}
              >
                {t(`demo.level.${l}`)}
              </button>
            ))}
          </div>
        </section>

        <section className="card flex flex-col justify-between gap-4 p-5 sm:p-6" aria-labelledby="inc-h">
          <div className="space-y-3">
            <h2 id="inc-h" className="flex items-center gap-2 font-display text-lg font-bold text-brand-dark">
              <Icon name="alert" className="h-5 w-5 text-accent" /> {t('demo.incidents')}
            </h2>
            <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-line bg-paper/60 px-3.5 py-2.5 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                className="h-5 w-5 accent-brand"
                defaultChecked={(() => {
                  try { return localStorage.getItem('mc_sim_pay') === 'failure' } catch { return false }
                })()}
                onChange={(e) => {
                  try {
                    if (e.target.checked) localStorage.setItem('mc_sim_pay', 'failure')
                    else localStorage.removeItem('mc_sim_pay')
                  } catch { /* ignorar */ }
                }}
              />
              {t('demo.payFail')}
            </label>
          </div>
          <div>
            <Link className="btn btn-secondary w-full sm:w-auto" to="/sim/taquillas">
              <Icon name="therm" className="h-4 w-4" /> {t('demo.coldAlarm')}
            </Link>
          </div>
        </section>

        <section className="card flex flex-col justify-between gap-4 p-5 sm:p-6" aria-labelledby="rst-h">
          <div className="space-y-4">
            <h2 id="rst-h" className="flex items-center gap-2 font-display text-lg font-bold text-brand-dark">
              <Icon name="refresh" className="h-5 w-5 text-brand" /> {t('demo.dangerZone')}
            </h2>

            <div className="space-y-2.5 rounded-2xl border border-line bg-paper/50 p-3.5">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-ink">{t('demo.clearOffers')}</p>
                <p className="text-xs text-muted">{t('demo.clearHint')}</p>
              </div>
              {confirmClear ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-danger !min-h-10 !px-4 text-sm" disabled={busy} onClick={clearOffers}>
                    {t('demo.clearConfirm')}
                  </button>
                  <button type="button" className="btn btn-secondary !min-h-10 !px-4 text-sm" onClick={() => setConfirmClear(false)}>
                    {t('common.cancel')}
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-danger !min-h-10 !px-4 text-sm" onClick={() => setConfirmClear(true)}>
                  {t('demo.clearOffers')}
                </button>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-line bg-paper/50 p-3.5">
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-ink">{t('demo.reset')}</p>
                <p className="text-xs text-muted">{t('demo.resetHint')}</p>
              </div>
              {confirmReset ? (
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn btn-danger !min-h-10 !px-4 text-sm" disabled={busy} onClick={reset}>
                    {t('demo.resetConfirm')}
                  </button>
                  <button type="button" className="btn btn-secondary !min-h-10 !px-4 text-sm" onClick={() => setConfirmReset(false)}>
                    {t('common.cancel')}
                  </button>
                </div>
              ) : (
                <button type="button" className="btn btn-danger !min-h-10 !px-4 text-sm" onClick={() => setConfirmReset(true)}>
                  {t('demo.reset')}
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}
